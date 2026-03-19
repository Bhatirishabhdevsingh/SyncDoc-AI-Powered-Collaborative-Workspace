"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  ApiError,
  fetchDocument,
  fetchMessages,
  sendMessage,
  updateDocument,
  uploadFile
} from "@/lib/api";
import { ensureSession } from "@/lib/session";
import { createSocket, disconnectSocket, emitDocumentOperation, getSocket } from "@/lib/socket";
import { isDirectSupabaseMode } from "@/lib/supabase";
import { applyTextOperation, deriveTextOperations } from "@/lib/text-operations";
import type { ChatMessage, DocumentDetail, PresenceUser, TextOperation } from "@/lib/types";
import { useAuthStore } from "@/store/auth-store";
import { useWorkspaceStore } from "@/store/workspace-store";
import { AiPanel } from "./AiPanel";
import type { AiAction } from "./AiPanel";
import { ChatSidebar } from "./ChatSidebar";
import { Editor } from "./Editor";
import { ShareModal } from "./ShareModal";

export function WorkspaceClient({ documentId }: { documentId: string }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const activeUsers = useWorkspaceStore((state) => state.activeUsers);
  const setMembers = useWorkspaceStore((state) => state.setMembers);
  const setActiveUsers = useWorkspaceStore((state) => state.setActiveUsers);
  const [document, setDocument] = useState<DocumentDetail | null>(null);
  const [content, setContent] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [requestedAiAction, setRequestedAiAction] = useState<{ action: AiAction; token: number } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [remoteCursors, setRemoteCursors] = useState<Array<{ userName: string; position: number }>>([]);
  const versionRef = useRef(0);
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const listenersBoundRef = useRef(false);
  const directSupabaseMode = isDirectSupabaseMode();

  const role = useMemo(() => {
    if (!document || !user) {
      return "VIEWER";
    }

    return document.members.find((member) => member.userId === user.id)?.role ?? "VIEWER";
  }, [document, user]);

  const shareDocument = useMemo(() => {
    if (!document) {
      return null;
    }

    return {
      id: document.id,
      title: document.title,
      updatedAt: new Date().toISOString(),
      ownerId: document.ownerId,
      role
    };
  }, [document, role]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const session = await ensureSession();
        if (!session.user || !session.accessToken) {
          throw new Error("Missing session");
        }

        const [detail, messageResponse] = await Promise.all([
          fetchDocument(documentId),
          fetchMessages(documentId)
        ]);

        if (cancelled) {
          return;
        }

        setDocument(detail);
        setContent(detail.content);
        setMessages(messageResponse.messages.reverse());
        setNextCursor(messageResponse.nextCursor);
        setMembers(detail.members);

        const latestAccessToken =
          useAuthStore.getState().accessToken ?? session.accessToken;

        if (!latestAccessToken) {
          throw new Error("Missing session token");
        }

        if (!directSupabaseMode) {
          const socket = createSocket(latestAccessToken, session.user.name);

          if (!listenersBoundRef.current) {
            socket.on("document-state", (payload: { content: string; version: number }) => {
              versionRef.current = payload.version;
              setContent(payload.content);
            });

            socket.on("document-operation", (payload: { operation: TextOperation; version: number }) => {
              setContent((current) => applyTextOperation(current, payload.operation));
              versionRef.current = payload.version;
            });

            socket.on("presence-update", (payload: { users: PresenceUser[] }) => {
              setActiveUsers(payload.users);
            });

            socket.on("cursor-update", (payload: { userName: string; position: number }) => {
              setRemoteCursors((current) => {
                const next = current.filter((entry) => entry.userName !== payload.userName);
                return [...next, { userName: payload.userName, position: payload.position }];
              });
            });

            socket.on("new-message", (payload: ChatMessage) => {
              setMessages((current) => {
                const withoutTemp = current.filter(
                  (entry) =>
                    !entry.id.startsWith("temp-") ||
                    entry.content !== payload.content ||
                    entry.sender?.id !== payload.sender?.id
                );
                if (withoutTemp.some((entry) => entry.id === payload.id)) {
                  return withoutTemp;
                }
                return [...withoutTemp, payload];
              });
            });

            socket.on("error", (payload: { message: string }) => {
              toast.error(payload.message);
            });

            listenersBoundRef.current = true;
          }

          socket.emit("join-document", { documentId });
        } else {
          setActiveUsers(session.user ? [session.user] : []);
        }
      } catch (error) {
        if (!cancelled) {
          router.replace("/login");
          toast.error(error instanceof Error ? error.message : "Unable to load workspace");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [directSupabaseMode, documentId, router, setActiveUsers, setMembers]);

  useEffect(() => {
    return () => {
      if (!directSupabaseMode) {
        getSocket()?.emit("leave-document", { documentId });
        disconnectSocket();
      }
    };
  }, [directSupabaseMode, documentId]);

  function queuePersistence(nextContent: string) {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    setSaveState("saving");
    saveTimerRef.current = setTimeout(() => {
      void updateDocument(documentId, { content: nextContent })
        .then(() => setSaveState("saved"))
        .catch((error) => {
          if (error instanceof ApiError && error.status === 403) {
            toast.error("You no longer have permission to edit");
          } else {
            toast.error(error instanceof Error ? error.message : "Save failed");
          }
          setSaveState("idle");
        });
    }, 3000);
  }

  function handleContentChange(nextValue: string) {
    if (role === "VIEWER") {
      return;
    }

    setContent(nextValue);

    if (directSupabaseMode) {
      queuePersistence(nextValue);
      return;
    }

    const operations = deriveTextOperations(content, nextValue, versionRef.current);
    let localVersion = versionRef.current;
    for (const operation of operations) {
      emitDocumentOperation(documentId, operation);
      localVersion += 1;
    }
    versionRef.current = localVersion;

    queuePersistence(nextValue);
  }

  function handleReplaceContent(nextValue: string) {
    if (role === "VIEWER") {
      return;
    }

    setContent(nextValue);

    if (directSupabaseMode) {
      queuePersistence(nextValue);
      setAiOpen(false);
      return;
    }

    const operations = deriveTextOperations(content, nextValue, versionRef.current);
    let localVersion = versionRef.current;
    for (const operation of operations) {
      emitDocumentOperation(documentId, operation);
      localVersion += 1;
    }
    versionRef.current = localVersion;
    queuePersistence(nextValue);
    setAiOpen(false);
  }

  function handleAiOpen(action?: AiAction) {
    setAiOpen(true);

    if (action) {
      setRequestedAiAction({ action, token: Date.now() });
    }
  }

  async function handleSendMessage(message: string) {
    const tempId = `temp-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      content: message,
      fileUrl: null,
      fileName: null,
      createdAt: new Date().toISOString(),
      sender: user,
      status: "sending"
    };

    setMessages((current) => [...current, optimistic]);
    try {
      const saved = await sendMessage(documentId, message);
      setMessages((current) =>
        current
          .filter((entry) => entry.id !== tempId)
          .concat(current.some((entry) => entry.id === saved.id) ? [] : [saved])
      );
    } catch (error) {
      setMessages((current) => current.filter((entry) => entry.id !== tempId));
      toast.error(error instanceof Error ? error.message : "Message failed");
    }
  }

  async function handleUpload(file: File) {
    toast.loading("Uploading file...", { id: "upload" });
    try {
      const saved = await uploadFile(documentId, file);
      if (directSupabaseMode) {
        setMessages((current) => [...current, saved]);
      }
      toast.success("File uploaded", { id: "upload" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed", {
        id: "upload"
      });
    }
  }

  async function handleLoadMore() {
    if (!nextCursor) {
      return;
    }

    const response = await fetchMessages(documentId, nextCursor);
    setMessages((current) => [...response.messages.reverse(), ...current]);
    setNextCursor(response.nextCursor);
  }

  function handleCursorChange(position: number) {
    if (!directSupabaseMode) {
      getSocket()?.emit("cursor-position", {
        documentId,
        position,
        userName: user?.name ?? "Anonymous"
      });
    }
  }

  if (loading || !document) {
    return (
      <main className="workspace-shell min-h-screen px-4 py-6 md:px-8">
        <div className="mx-auto grid max-w-7xl gap-4 xl:grid-cols-[1fr,20rem,22.5rem]">
          <div className="panel h-[72vh] animate-pulse bg-slate-100" />
          <div className="panel hidden h-[72vh] animate-pulse bg-slate-100 md:block" />
          <div className="panel hidden h-[72vh] animate-pulse bg-slate-100 xl:block" />
        </div>
      </main>
    );
  }

  return (
    <main className="workspace-shell min-h-screen px-4 py-6 md:px-8">
      <div className="ambient-drift ambient-orb left-0 top-24 h-48 w-48 bg-sky-300/60" />
      <div className="ambient-drift ambient-orb bottom-10 right-0 h-56 w-56 bg-orange-200/60" />
      <div className="mx-auto max-w-7xl">
        <section
          className="reveal-up glass-panel relative mb-4 overflow-hidden px-5 py-5 md:px-6"
          style={{ ["--enter-delay" as string]: "60ms" }}
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 via-accent to-orange-400" />
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.24em] text-accent">Workspace Room</p>
              <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-4xl">{document.title}</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted">
                Shared editing, scoped chat, live presence, and AI assistance in one focused space.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className={`badge ${role === "OWNER" ? "bg-amber-100 text-amber-800" : role === "EDITOR" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>
                  {role}
                </span>
                <span className="badge bg-white text-slate-700">
                  {directSupabaseMode ? "Supabase mode" : `${activeUsers.length} active now`}
                </span>
                <span className="badge bg-white text-slate-700">{messages.length} chat items</span>
                <span className="badge bg-white text-slate-700">
                  {saveState === "saving"
                    ? "Syncing..."
                    : saveState === "saved"
                      ? "Saved"
                      : directSupabaseMode
                        ? "Direct sync"
                        : "Live synced"}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <button className="button-secondary w-full md:hidden sm:w-auto" onClick={() => setMobileChatOpen(true)} type="button">
                Open chat
              </button>
              <button className="button-secondary w-full xl:hidden sm:w-auto" onClick={() => handleAiOpen()} type="button">
                Open AI
              </button>
              <button className="button-secondary w-full sm:w-auto" onClick={() => router.push("/dashboard")} type="button">
                Back to dashboard
              </button>
              <button className="button-secondary w-full sm:w-auto" onClick={() => handleAiOpen("summarize")} type="button">
                Summarize
              </button>
              <button className="button-primary w-full sm:w-auto" onClick={() => handleAiOpen()} type="button">
                AI Assist
              </button>
              <button className="button-secondary w-full sm:w-auto" onClick={() => setShareOpen(true)} type="button">
                {role === "OWNER" ? "Manage access" : "Members"}
              </button>
            </div>
          </div>
        </section>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr),20rem,22.5rem]">
          <div className="reveal-up" style={{ ["--enter-delay" as string]: "140ms" }}>
            <Editor
              activeUsers={activeUsers}
              onChange={handleContentChange}
              onCursorChange={handleCursorChange}
              readOnly={role === "VIEWER"}
              remoteCursors={remoteCursors}
              saveState={saveState}
              title={document.title}
              value={content}
            />
          </div>
          <div className="reveal-up" style={{ ["--enter-delay" as string]: "220ms" }}>
            <ChatSidebar
              canSend={role !== "VIEWER"}
              currentUserId={user?.id}
              hasMore={Boolean(nextCursor)}
              messages={messages}
              mobileOpen={mobileChatOpen}
              onClose={() => setMobileChatOpen(false)}
              onLoadMore={handleLoadMore}
              onSend={handleSendMessage}
              onUpload={handleUpload}
            />
          </div>
          <div className="reveal-up" style={{ ["--enter-delay" as string]: "280ms" }}>
            <AiPanel
              content={content}
              documentId={documentId}
              onClose={() => setAiOpen(false)}
              onReplaceContent={handleReplaceContent}
              open={aiOpen}
              requestedAction={requestedAiAction}
            />
          </div>
        </div>
      </div>
      <ShareModal
        document={shareDocument}
        onClose={() => setShareOpen(false)}
        open={shareOpen}
      />
    </main>
  );
}
