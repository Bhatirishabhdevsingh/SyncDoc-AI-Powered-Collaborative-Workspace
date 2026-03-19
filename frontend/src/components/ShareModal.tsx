"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  fetchDocument,
  removeMember,
  shareDocument,
  updateMemberRole
} from "@/lib/api";
import type { DocumentMember, DocumentSummary } from "@/lib/types";

export function ShareModal({
  document,
  open,
  onClose
}: {
  document: DocumentSummary | null;
  open: boolean;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"EDITOR" | "VIEWER">("EDITOR");
  const [members, setMembers] = useState<DocumentMember[]>([]);

  useEffect(() => {
    if (!open || !document) {
      return;
    }

    setLoading(true);
    void fetchDocument(document.id)
      .then((detail) => setMembers(detail.members))
      .catch((error) => {
        toast.error(error instanceof Error ? error.message : "Unable to load members");
      })
      .finally(() => setLoading(false));
  }, [document?.id, open]);

  if (!open || !document) {
    return null;
  }

  const activeDocument = document;
  const canManage = activeDocument.role === "OWNER";

  async function handleShare() {
    if (!email.trim()) {
      return;
    }

    try {
      const member = await shareDocument(activeDocument.id, { email: email.trim(), role });
      setMembers((current) => {
        const next = current.filter((entry) => entry.userId !== member.userId);
        return [...next, member];
      });
      setEmail("");
      toast.success("Member invited");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Share failed");
    }
  }

  async function handleRoleChange(userId: string, nextRole: "EDITOR" | "VIEWER") {
    try {
      const member = await updateMemberRole(activeDocument.id, userId, { role: nextRole });
      setMembers((current) =>
        current.map((entry) => (entry.userId === userId ? member : entry))
      );
      toast.success("Role updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update role");
    }
  }

  async function handleRemove(userId: string) {
    try {
      await removeMember(activeDocument.id, userId);
      setMembers((current) => current.filter((entry) => entry.userId !== userId));
      toast.success("Member removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to remove member");
    }
  }

  return (
    <div className="modal-backdrop-enter fixed inset-0 z-50 overflow-y-auto bg-slate-950/40 px-4 py-6">
      <div className="flex min-h-full items-center justify-center">
        <div className="modal-panel-enter panel w-full max-w-2xl overflow-hidden p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.2em] text-accent">Share document</p>
              <h3 className="mt-2 text-2xl font-semibold">{activeDocument.title}</h3>
            </div>
            <button className="button-secondary px-3 py-2" onClick={onClose} type="button">
              Close
            </button>
          </div>

          {canManage ? (
            <div className="mt-6 grid gap-3 rounded-3xl bg-slate-50 p-4 md:grid-cols-[1fr,180px,120px]">
              <input
                className="input"
                placeholder="teammate@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <select
                className="input"
                value={role}
                onChange={(event) => setRole(event.target.value as "EDITOR" | "VIEWER")}
              >
                <option value="EDITOR">Editor</option>
                <option value="VIEWER">Viewer</option>
              </select>
              <button className="button-primary" onClick={() => void handleShare()} type="button">
                Share
              </button>
            </div>
          ) : null}

          <div className="mt-6 max-h-[52vh] space-y-3 overflow-y-auto pr-1">
            <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-muted">Members</h4>
            {loading ? (
              <div className="space-y-3">
                <div className="h-16 animate-pulse rounded-3xl bg-slate-100" />
                <div className="h-16 animate-pulse rounded-3xl bg-slate-100" />
              </div>
            ) : (
              members.map((member) => (
                <div
                  key={member.userId}
                  className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <p className="font-medium text-ink">{member.name}</p>
                    <p className="text-sm text-muted">{member.email}</p>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    {canManage && member.role !== "OWNER" ? (
                      <>
                        <select
                          className="input min-w-[130px]"
                          value={member.role}
                          onChange={(event) =>
                            void handleRoleChange(
                              member.userId,
                              event.target.value as "EDITOR" | "VIEWER"
                            )
                          }
                        >
                          <option value="EDITOR">Editor</option>
                          <option value="VIEWER">Viewer</option>
                        </select>
                        <button
                          className="button-secondary px-3 py-2 text-sm"
                          onClick={() => void handleRemove(member.userId)}
                          type="button"
                        >
                          Remove
                        </button>
                      </>
                    ) : (
                      <span className="badge bg-slate-100 text-slate-700">{member.role}</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
