"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { apiStream } from "@/lib/api";

export type AiAction = "summarize" | "fix-grammar";

export function AiPanel({
  documentId,
  content,
  open,
  onClose,
  onReplaceContent,
  requestedAction
}: {
  documentId: string;
  content: string;
  open: boolean;
  onClose: () => void;
  onReplaceContent?: (nextContent: string) => void;
  requestedAction?: { action: AiAction; token: number } | null;
}) {
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastAction, setLastAction] = useState<AiAction | null>(null);
  const handledActionTokenRef = useRef<number | null>(null);

  function parseSseChunk(block: string) {
    const lines = block
      .split("\n")
      .map((line) => line.trimEnd())
      .filter(Boolean);
    const eventName = lines.find((line) => line.startsWith("event: "))?.slice(7).trim() ?? "message";
    const rawData = lines
      .filter((line) => line.startsWith("data: "))
      .map((line) => line.slice(6))
      .join("\n");

    return { eventName, rawData };
  }

  async function runAction(action: AiAction) {
    setOutput("");
    setLastAction(action);
    setLoading(true);

    try {
      const response = await apiStream(`/documents/${documentId}/ai`, {
        method: "POST",
        body: JSON.stringify({ action, content })
      });

      if (!response.ok) {
        const payload = await response.json().catch(async () => {
          const rawText = await response.text().catch(() => "");
          return rawText ? { message: rawText } : null;
        });

        throw new Error(payload?.message ?? "Unable to stream AI response");
      }

      if (!response.body) {
        throw new Error("AI response stream was not available");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const { eventName, rawData } = parseSseChunk(part);

          if (!rawData) {
            continue;
          }

          if (eventName === "error") {
            throw new Error(JSON.parse(rawData) as string);
          }

          if (rawData === "[DONE]") {
            continue;
          }

          setOutput((current) => current + (JSON.parse(rawData) as string));
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI request failed");
    } finally {
      setLoading(false);
    }
  }

  async function copyOutput() {
    await navigator.clipboard.writeText(output);
    toast.success("Copied to clipboard");
  }

  useEffect(() => {
    if (!requestedAction || loading || handledActionTokenRef.current === requestedAction.token) {
      return;
    }

    handledActionTokenRef.current = requestedAction.token;
    void runAction(requestedAction.action);
  }, [loading, requestedAction]);

  return (
    <aside
      className={`panel flex h-full flex-col overflow-hidden ${
        open
          ? "mobile-sheet-enter fixed inset-x-3 bottom-3 top-20 z-40 w-auto sm:inset-y-4 sm:right-4 sm:left-auto sm:w-[min(24rem,calc(100vw-2rem))]"
          : "hidden xl:flex xl:w-[22.5rem]"
      }`}
    >
      <div className="chat-stripe flex justify-end border-b border-line px-4 py-4 sm:px-5">
        <button className="button-secondary w-full px-3 py-2 sm:w-auto" onClick={onClose} type="button">
          Close
        </button>
      </div>

      <div className="grid gap-3 border-b border-line px-4 py-4 sm:grid-cols-2 sm:px-5">
        <button className="glass-panel min-w-0 px-4 py-4 text-left transition hover:-translate-y-0.5" disabled={loading} onClick={() => void runAction("summarize")} type="button">
          <p className="text-sm font-semibold text-ink">Summarize</p>
        </button>
        <button className="glass-panel min-w-0 px-4 py-4 text-left transition hover:-translate-y-0.5" disabled={loading} onClick={() => void runAction("fix-grammar")} type="button">
          <p className="text-sm font-semibold text-ink">Fix Grammar</p>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto bg-slate-50 px-4 py-4 sm:px-5 sm:py-5">
        <div className="min-h-40 rounded-[1.75rem] border border-line bg-white p-4 text-sm leading-7 text-slate-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] whitespace-pre-wrap break-words">
          {output}
          {loading ? <span className="inline-block h-4 w-2 animate-pulse-slow rounded bg-accent align-middle" /> : null}
        </div>
      </div>

      {output ? (
        <div className="border-t border-line bg-white px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="button-secondary flex-1" onClick={() => void copyOutput()} type="button">
              Copy
            </button>
            {lastAction === "fix-grammar" && onReplaceContent ? (
              <button className="button-primary flex-1" onClick={() => onReplaceContent(output)} type="button">
                Replace
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
