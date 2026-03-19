"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/types";

function isImage(message: ChatMessage) {
  const url = message.fileUrl ?? "";
  return /\.(png|jpe?g|gif|webp|svg)$/i.test(url);
}

export function ChatSidebar({
  messages,
  canSend,
  currentUserId,
  onSend,
  onUpload,
  hasMore,
  onLoadMore,
  mobileOpen,
  onClose
}: {
  messages: ChatMessage[];
  canSend: boolean;
  currentUserId?: string;
  onSend: (content: string) => Promise<void>;
  onUpload: (file: File) => Promise<void>;
  hasMore: boolean;
  onLoadMore: () => Promise<void>;
  mobileOpen: boolean;
  onClose: () => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const container = listRef.current;
    if (!container) {
      return;
    }

    container.scrollTop = container.scrollHeight;
  }, [messages.length]);

  async function handleSend() {
    if (!message.trim() || sending) {
      return;
    }

    setSending(true);
    await onSend(message.trim());
    setMessage("");
    setSending(false);
  }

  async function handleScroll() {
    const container = listRef.current;
    if (!container || container.scrollTop > 20 || !hasMore) {
      return;
    }

    await onLoadMore();
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    await onUpload(file);
    event.target.value = "";
  }

  return (
    <aside
      className={`panel flex h-full flex-col overflow-hidden ${
        mobileOpen
          ? "mobile-sheet-enter fixed inset-y-4 right-4 z-40 w-[min(22rem,calc(100vw-2rem))]"
          : "hidden md:flex md:w-80"
      }`}
    >
      <div className="chat-stripe flex items-center justify-between border-b border-line px-5 py-4">
        <div>
          <h2 className="text-lg font-semibold">Document Chat</h2>
          <p className="text-xs text-muted">Live conversation stays scoped to this document.</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="badge bg-white text-slate-700">{messages.length} messages</span>
            <span className={`badge ${canSend ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
              {canSend ? "Can reply" : "Read only"}
            </span>
          </div>
        </div>
        <button className="button-secondary px-3 py-2 md:hidden" onClick={onClose} type="button">
          Close
        </button>
      </div>

      <div
        ref={listRef}
        className="scroll-fade flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4"
        onScroll={() => void handleScroll()}
      >
        {hasMore ? (
          <button className="mx-auto block text-xs font-semibold text-accent" onClick={() => void onLoadMore()} type="button">
            Load older messages
          </button>
        ) : null}
        {messages.length === 0 ? (
          <div className="glass-panel mt-6 px-4 py-5 text-center">
            <p className="text-sm font-semibold text-ink">No messages yet</p>
            <p className="mt-2 text-sm text-muted">
              Start the room conversation here so document context stays close to the work.
            </p>
          </div>
        ) : null}
        {messages.map((entry) => (
          <div
            key={entry.id}
            className={`flex ${entry.sender?.id === currentUserId ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[92%] rounded-[1.5rem] border p-3 ${
                entry.sender?.id === currentUserId
                  ? "border-indigo-200 bg-indigo-50"
                  : "border-line bg-white"
              }`}
            >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">{entry.sender?.id === currentUserId ? "You" : entry.sender?.name ?? "Unknown"}</p>
              <span className="text-[11px] uppercase tracking-[0.16em] text-muted">
                {entry.status === "sending"
                  ? "sending"
                  : new Date(entry.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit"
                    })}
              </span>
            </div>
            {entry.content ? <p className="mt-2 text-sm leading-6 text-slate-700">{entry.content}</p> : null}
            {entry.fileUrl ? (
              <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-slate-50">
                {isImage(entry) ? (
                  <img alt={entry.fileName ?? "Uploaded image"} className="h-40 w-full object-cover" src={entry.fileUrl} />
                ) : (
                  <div className="flex items-center justify-between px-4 py-4">
                    <div>
                      <p className="text-sm font-semibold text-ink">PDF Attachment</p>
                      <p className="text-xs text-muted">{entry.fileName}</p>
                    </div>
                    <a
                      className="button-secondary px-3 py-2 text-xs"
                      href={entry.fileUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Open
                    </a>
                  </div>
                )}
              </div>
            ) : null}
            </div>
          </div>
        ))}
      </div>

      {canSend ? (
        <div className="border-t border-line bg-white px-4 py-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className="input"
              placeholder="Send a thought, decision, or update..."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void handleSend();
                }
              }}
            />
            <button className="button-primary px-4 sm:min-w-[96px]" disabled={sending} onClick={() => void handleSend()} type="button">
              Send
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input className="hidden" onChange={(event) => void handleFileChange(event)} ref={fileRef} type="file" />
            <button className="button-secondary w-full border-dashed px-3 py-2 text-sm sm:w-auto" onClick={() => fileRef.current?.click()} type="button">
              Upload file
            </button>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted">Images and PDF up to 10MB</p>
          </div>
        </div>
      ) : (
        <div className="border-t border-line bg-white px-4 py-4 text-sm text-muted">
          Chat is disabled for viewers.
        </div>
      )}
    </aside>
  );
}
