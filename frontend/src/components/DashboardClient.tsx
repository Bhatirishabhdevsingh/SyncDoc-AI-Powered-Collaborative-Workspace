"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  createDocument,
  deleteDocument,
  fetchDocuments,
  logoutUser,
  updateDocument
} from "@/lib/api";
import { ensureSession } from "@/lib/session";
import type { DocumentSummary } from "@/lib/types";
import { useAuthStore } from "@/store/auth-store";
import { useWorkspaceStore } from "@/store/workspace-store";
import { DocumentCard } from "./DocumentCard";
import { ShareModal } from "./ShareModal";

export function DashboardClient() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const documents = useWorkspaceStore((state) => state.documents);
  const setDocuments = useWorkspaceStore((state) => state.setDocuments);
  const upsertDocument = useWorkspaceStore((state) => state.upsertDocument);
  const removeDocumentFromStore = useWorkspaceStore((state) => state.removeDocument);
  const [loading, setLoading] = useState(true);
  const [shareTarget, setShareTarget] = useState<DocumentSummary | null>(null);
  const ownedDocuments = documents.filter((document) => document.role === "OWNER").length;
  const editableDocuments = documents.filter((document) => document.role === "EDITOR").length;
  const viewerDocuments = documents.filter((document) => document.role === "VIEWER").length;

  useEffect(() => {
    void (async () => {
      try {
        await ensureSession();
        const documents = await fetchDocuments();
        setDocuments(documents);
      } catch (error) {
        router.replace("/login");
        toast.error(error instanceof Error ? error.message : "Please sign in again");
      } finally {
        setLoading(false);
      }
    })();
  }, [router, setDocuments]);

  async function handleCreateDocument() {
    try {
      const document = await createDocument();
      toast.success("Document created");
      router.push(`/document/${document.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create document");
    }
  }

  async function handleRename(id: string, title: string) {
    const existing = documents.find((entry) => entry.id === id);
    if (!existing) {
      return;
    }

    upsertDocument({ ...existing, title });

    try {
      await updateDocument(id, { title });
      toast.success("Document renamed");
    } catch (error) {
      upsertDocument(existing);
      toast.error(error instanceof Error ? error.message : "Rename failed");
    }
  }

  async function handleDelete(id: string) {
    const confirmed = window.confirm("Delete this document permanently?");
    if (!confirmed) {
      return;
    }

    const previous = documents;
    removeDocumentFromStore(id);

    try {
      await deleteDocument(id);
      toast.success("Document deleted");
    } catch (error) {
      setDocuments(previous);
      toast.error(error instanceof Error ? error.message : "Delete failed");
    }
  }

  async function handleLogout() {
    try {
      await logoutUser();
    } finally {
      clearAuth();
      router.replace("/login");
    }
  }

  return (
    <main className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="relative overflow-hidden rounded-[2.4rem] border border-slate-900/10 bg-slate-950 px-6 py-7 text-white shadow-panel md:px-8 md:py-8">
          <div className="absolute inset-0 soft-grid opacity-15" />
          <div className="absolute right-0 top-0 h-56 w-56 rounded-full bg-sky-400/15 blur-3xl" />
          <div className="absolute bottom-0 left-0 h-44 w-44 rounded-full bg-orange-400/15 blur-3xl" />
          <div
            className="reveal-up relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between"
            style={{ ["--enter-delay" as string]: "40ms" }}
          >
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.2em] text-sky-300">Dashboard</p>
              <h1 className="mt-3 max-w-3xl font-display text-3xl font-semibold md:text-5xl">
                Your collaborative workspace is ready to move fast.
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-slate-300 md:text-base">
                Create new docs, share access with your team, and step back into active rooms without losing context.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="w-full rounded-2xl border border-white/10 bg-white/8 px-4 py-3 text-sm text-slate-100 sm:w-auto">
                {user?.name ?? "Workspace Member"}
              </div>
              <button
                className="button-primary w-full bg-white text-slate-950 hover:bg-slate-100 sm:w-auto"
                onClick={() => void handleCreateDocument()}
                type="button"
              >
                New Document
              </button>
              <button
                className="button-secondary w-full border-white/20 bg-white/5 text-white hover:border-white hover:text-white sm:w-auto"
                onClick={() => void handleLogout()}
                type="button"
              >
                Logout
              </button>
            </div>
          </div>

          <div className="relative mt-6 grid gap-3 md:grid-cols-3 xl:max-w-3xl">
            {[
              { label: "Total docs", value: documents.length, tone: "text-sky-200" },
              { label: "Owned by you", value: ownedDocuments, tone: "text-orange-200" },
              { label: "Editable", value: editableDocuments + ownedDocuments, tone: "text-emerald-200" }
            ].map((item, index) => (
              <div
                key={item.label}
                className="reveal-up rounded-[1.6rem] border border-white/10 bg-white/6 px-4 py-4 backdrop-blur"
                style={{ ["--enter-delay" as string]: `${120 + index * 70}ms` }}
              >
                <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{item.label}</p>
                <p className={`mt-2 text-3xl font-semibold ${item.tone}`}>{item.value}</p>
              </div>
            ))}
          </div>
        </header>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            {
              label: "Viewer access",
              value: viewerDocuments,
              note: "Docs where you can read and follow updates."
            },
            {
              label: "Shared rooms",
              value: documents.length - ownedDocuments,
              note: "Collaborative spaces people have invited you into."
            },
            {
              label: "Quick action",
              value: loading ? "..." : documents.length ? "Resume work" : "Create first doc",
              note: "Jump back into your flow without setup friction."
            }
          ].map((item, index) => (
            <div
              key={item.label}
              className="reveal-up metric-card"
              style={{ ["--enter-delay" as string]: `${220 + index * 70}ms` }}
            >
              <p className="text-xs uppercase tracking-[0.18em] text-muted">{item.label}</p>
              <p className="mt-2 text-2xl font-semibold text-ink">{item.value}</p>
              <p className="mt-2 text-sm text-muted">{item.note}</p>
            </div>
          ))}
        </section>

        <section className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="panel h-56 animate-pulse bg-slate-100" />
              ))
            : documents.map((document, index) => (
                <div
                  key={document.id}
                  className="reveal-up"
                  style={{ ["--enter-delay" as string]: `${280 + index * 55}ms` }}
                >
                  <DocumentCard
                    document={document}
                    onDelete={handleDelete}
                    onRename={handleRename}
                    onShare={setShareTarget}
                  />
                </div>
              ))}
        </section>

        {!loading && documents.length === 0 ? (
          <section
            className="reveal-scale panel mt-6 overflow-hidden px-6 py-8 md:px-8"
            style={{ ["--enter-delay" as string]: "340ms" }}
          >
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.2em] text-accent">Start here</p>
                <h2 className="mt-3 font-display text-3xl font-semibold">Create your first collaborative document</h2>
                <p className="mt-3 max-w-2xl text-sm text-muted">
                  Spin up a document, invite a teammate, and start editing with chat and AI support in the same flow.
                </p>
              </div>
              <button className="button-primary w-full md:w-auto" onClick={() => void handleCreateDocument()} type="button">
                Create document
              </button>
            </div>
          </section>
        ) : null}
      </div>

      <ShareModal document={shareTarget} onClose={() => setShareTarget(null)} open={Boolean(shareTarget)} />
    </main>
  );
}
