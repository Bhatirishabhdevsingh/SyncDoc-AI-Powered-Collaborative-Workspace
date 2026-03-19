"use client";

import { useState } from "react";
import Link from "next/link";
import type { DocumentSummary } from "@/lib/types";

function roleClass(role: DocumentSummary["role"]) {
  if (role === "OWNER") {
    return "bg-amber-100 text-amber-800";
  }
  if (role === "EDITOR") {
    return "bg-emerald-100 text-emerald-700";
  }
  return "bg-slate-100 text-slate-600";
}

export function DocumentCard({
  document,
  onRename,
  onDelete,
  onShare
}: {
  document: DocumentSummary;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onShare: (document: DocumentSummary) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(document.title);
  const [pending, setPending] = useState(false);

  async function submitRename() {
    if (!title.trim() || title.trim() === document.title) {
      setTitle(document.title);
      setEditing(false);
      return;
    }

    setPending(true);
    await onRename(document.id, title.trim());
    setPending(false);
    setEditing(false);
  }

  return (
    <article className="panel group relative overflow-hidden p-5 transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_50px_rgba(15,23,42,0.12)]">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 via-accent to-orange-400 opacity-80" />
      <div className="flex items-start justify-between gap-4">
        <span className={`badge ${roleClass(document.role)}`}>{document.role}</span>
        {document.role === "OWNER" ? (
          <div className="flex flex-wrap gap-2 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
            <button className="button-secondary px-3 py-2 text-xs" onClick={() => setEditing(true)} type="button">
              Rename
            </button>
            <button className="button-secondary px-3 py-2 text-xs" onClick={() => onShare(document)} type="button">
              Share
            </button>
            <button
              className="rounded-2xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
              onClick={() => void onDelete(document.id)}
              type="button"
            >
              Delete
            </button>
          </div>
        ) : null}
      </div>

      {editing ? (
        <div className="mt-6 space-y-3">
          <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} />
          <div className="flex gap-2">
            <button className="button-primary flex-1" disabled={pending} onClick={() => void submitRename()} type="button">
              Save
            </button>
            <button
              className="button-secondary flex-1"
              onClick={() => {
                setEditing(false);
                setTitle(document.title);
              }}
              type="button"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <Link className="mt-6 block" href={`/document/${document.id}`}>
            <h3 className="font-display text-xl font-semibold text-ink">{document.title}</h3>
            <p className="mt-3 text-sm text-muted">
              Updated {new Date(document.updatedAt).toLocaleString()}
            </p>
          </Link>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs uppercase tracking-[0.18em] text-muted">
              {document.role === "OWNER" ? "Full control" : document.role === "EDITOR" ? "Can edit" : "Read only"}
            </p>
            {document.role !== "OWNER" ? (
              <button className="button-secondary w-full text-sm sm:w-auto" onClick={() => onShare(document)} type="button">
                View Members
              </button>
            ) : null}
          </div>
        </>
      )}
    </article>
  );
}
