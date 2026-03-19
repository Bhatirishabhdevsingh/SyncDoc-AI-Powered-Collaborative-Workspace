import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const aiSchema = z.object({
  action: z.enum(["summarize", "fix-grammar"]),
  content: z.string()
});

function getBearerToken(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  return authHeader.slice(7);
}

function getPrompt(action: "summarize" | "fix-grammar", content: string) {
  if (action === "summarize") {
    return `Summarize the following document concisely in 3-5 sentences:\n\n${content}`;
  }

  return `Fix all grammar, spelling, and tone issues in the following text. Return ONLY the corrected text, no explanations:\n\n${content}`;
}

function chunkText(content: string, chunkSize = 160) {
  if (!content.trim()) {
    return ["No AI output was returned."];
  }

  const chunks: string[] = [];

  for (let index = 0; index < content.length; index += chunkSize) {
    chunks.push(content.slice(index, index + chunkSize));
  }

  return chunks;
}

function extractGeminiText(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return "";
  }

  const candidates = Array.isArray((payload as { candidates?: unknown[] }).candidates)
    ? (payload as { candidates: Array<{ content?: { parts?: Array<{ text?: string }> } }> }).candidates
    : [];

  return candidates
    .flatMap((candidate) => candidate.content?.parts ?? [])
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("");
}

async function generateGeminiText(prompt: string, action: "summarize" | "fix-grammar") {
  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

  if (!apiKey) {
    throw new Error("Gemini API key is missing on the frontend server.");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: action === "summarize" ? 0.4 : 0.2
        }
      }),
      cache: "no-store"
    }
  );

  const rawBody = await response.text();
  const payload = rawBody ? (JSON.parse(rawBody) as unknown) : null;

  if (!response.ok) {
    const message =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      payload.error &&
      typeof payload.error === "object" &&
      "message" in payload.error &&
      typeof payload.error.message === "string"
        ? payload.error.message
        : "Gemini request failed.";

    throw new Error(message);
  }

  const text = extractGeminiText(payload).trim();

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}

export async function POST(
  request: NextRequest,
  context: { params: { id: string } }
) {
  const token = getBearerToken(request);

  if (!token) {
    return Response.json(
      { error: "Unauthorized", message: "Missing token" },
      { status: 401 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return Response.json(
      {
        error: "Configuration Error",
        message: "Supabase environment variables are missing on the frontend server."
      },
      { status: 500 }
    );
  }

  const parsedBody = aiSchema.safeParse(await request.json().catch(() => null));

  if (!parsedBody.success) {
    return Response.json(
      {
        error: "Bad Request",
        message: "Validation failed",
        details: parsedBody.error.flatten()
      },
      { status: 400 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    },
    global: {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  });

  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser(token);

  if (userError || !user) {
    return Response.json(
      { error: "Unauthorized", message: "Invalid or expired token" },
      { status: 401 }
    );
  }

  const { data: membership, error: membershipError } = await supabase
    .from("document_members")
    .select("role")
    .eq("document_id", context.params.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    return Response.json(
      {
        error: "Database Error",
        message: membershipError.message || "Unable to verify document access."
      },
      { status: 500 }
    );
  }

  if (!membership) {
    return Response.json(
      { error: "Forbidden", message: "You do not have access to this document." },
      { status: 403 }
    );
  }

  try {
    const text = await generateGeminiText(
      getPrompt(parsedBody.data.action, parsedBody.data.content),
      parsedBody.data.action
    );
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        for (const chunk of chunkText(text)) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
        }

        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive"
      }
    });
  } catch (error) {
    return Response.json(
      {
        error: "AI Error",
        message: error instanceof Error ? error.message : "AI request failed"
      },
      { status: 502 }
    );
  }
}
