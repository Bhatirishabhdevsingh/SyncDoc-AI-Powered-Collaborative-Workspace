import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { authenticateToken } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { env } from "../env";
import { getGeminiClient } from "../lib/gemini";
import { asyncHandler } from "../utils/async-handler";

const aiSchema = z.object({
  action: z.enum(["summarize", "fix-grammar"]),
  content: z.string()
});

const prompts = {
  summarize: (content: string) =>
    `Summarize the following document concisely in 3-5 sentences:\n\n${content}`,
  "fix-grammar": (content: string) =>
    "Fix all grammar, spelling, and tone issues in the following text. Return ONLY the corrected text, no explanations:\n\n" +
    content
};

export const aiRouter = Router({ mergeParams: true });

aiRouter.post(
  "/ai",
  authenticateToken,
  requireRole(Role.OWNER, Role.EDITOR, Role.VIEWER),
  asyncHandler(async (req, res) => {
    if (!env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "Configuration Error",
        message: "Gemini API key is missing"
      });
    }

    const data = aiSchema.parse(req.body);
    const gemini = getGeminiClient();
    try {
      const result = await gemini.models.generateContentStream({
        model: env.GEMINI_MODEL,
        contents: prompts[data.action](data.content)
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      for await (const chunk of result) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify(text)}\n\n`);
        }
      }

      res.write("data: [DONE]\n\n");
      res.end();
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI request failed";

      if (!res.headersSent) {
        return res.status(502).json({
          error: "AI Error",
          message
        });
      }

      res.write(`event: error\ndata: ${JSON.stringify(message)}\n\n`);
      res.end();
    }
  })
);
