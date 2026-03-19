import type { Server as HttpServer } from "http";
import { Role } from "@prisma/client";
import { Server } from "socket.io";
import type { Socket } from "socket.io";
import { prisma } from "../lib/prisma";
import { verifyAccessToken } from "../lib/auth";
import { formatMessage } from "../lib/chat";
import { env } from "../env";

type UserPresence = {
  id: string;
  email: string;
  name: string;
};

type Operation = {
  type: "insert" | "delete";
  position: number;
  text?: string;
  length?: number;
  version: number;
};

type StoredOperation = Operation & {
  appliedVersion: number;
};

type DocumentState = {
  version: number;
  content: string;
  pendingOps: StoredOperation[];
  users: Map<string, UserPresence>;
  dirtyOpsCount: number;
  flushTimeout?: NodeJS.Timeout;
};

declare module "socket.io" {
  interface SocketData {
    user?: UserPresence;
    documentRoles?: Map<string, Role>;
  }
}

const documentStates = new Map<string, DocumentState>();
let ioInstance: Server | null = null;

function getAllowedOrigins() {
  const origins = new Set([env.FRONTEND_URL]);

  if (env.NODE_ENV !== "production") {
    const frontendUrl = new URL(env.FRONTEND_URL);
    const alternateHost =
      frontendUrl.hostname === "localhost"
        ? "127.0.0.1"
        : frontendUrl.hostname === "127.0.0.1"
          ? "localhost"
          : null;

    if (alternateHost) {
      origins.add(
        `${frontendUrl.protocol}//${alternateHost}${frontendUrl.port ? `:${frontendUrl.port}` : ""}`
      );
    }
  }

  return origins;
}

function parseCookie(headerValue: string | undefined, name: string) {
  if (!headerValue) {
    return undefined;
  }

  const cookies = headerValue.split(";").map((part) => part.trim());
  const match = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

function getDocumentRoom(documentId: string) {
  return `doc:${documentId}`;
}

async function getOrLoadDocumentState(documentId: string) {
  const existing = documentStates.get(documentId);
  if (existing) {
    return existing;
  }

  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: { content: true }
  });

  if (!document) {
    throw new Error("Document not found");
  }

  const state: DocumentState = {
    version: 0,
    content: document.content,
    pendingOps: [],
    users: new Map(),
    dirtyOpsCount: 0
  };

  documentStates.set(documentId, state);
  return state;
}

function applyOperation(content: string, operation: Operation) {
  if (operation.type === "insert") {
    return (
      content.slice(0, operation.position) +
      (operation.text ?? "") +
      content.slice(operation.position)
    );
  }

  return (
    content.slice(0, operation.position) +
    content.slice(operation.position + (operation.length ?? 0))
  );
}

function transformOperation(
  incoming: Operation,
  againstOperations: StoredOperation[]
) {
  const transformed: Operation = { ...incoming };

  for (const prior of againstOperations) {
    if (prior.type === "insert") {
      const insertLength = prior.text?.length ?? 0;

      if (transformed.type === "insert") {
        if (prior.position <= transformed.position) {
          transformed.position += insertLength;
        }
      } else if (prior.position < transformed.position) {
        transformed.position += insertLength;
      } else if (
        prior.position < transformed.position + (transformed.length ?? 0)
      ) {
        transformed.length = (transformed.length ?? 0) + insertLength;
      }
      continue;
    }

    const deleteLength = prior.length ?? 0;
    if (transformed.type === "insert") {
      if (prior.position < transformed.position) {
        transformed.position -= Math.min(
          deleteLength,
          transformed.position - prior.position
        );
      }
      continue;
    }

    const start = transformed.position;
    const end = transformed.position + (transformed.length ?? 0);
    const priorStart = prior.position;
    const priorEnd = prior.position + deleteLength;

    if (priorEnd <= start) {
      transformed.position -= deleteLength;
      continue;
    }

    if (priorStart >= end) {
      continue;
    }

    const overlapStart = Math.max(start, priorStart);
    const overlapEnd = Math.min(end, priorEnd);
    const overlapLength = Math.max(0, overlapEnd - overlapStart);

    if (priorStart < start) {
      transformed.position = priorStart;
    }

    transformed.length = Math.max(0, (transformed.length ?? 0) - overlapLength);
  }

  return transformed;
}

function getPresenceUsers(state: DocumentState) {
  const uniqueUsers = new Map<string, UserPresence>();

  for (const user of state.users.values()) {
    uniqueUsers.set(user.id, user);
  }

  return Array.from(uniqueUsers.values());
}

async function flushDocument(documentId: string) {
  const state = documentStates.get(documentId);
  if (!state || state.dirtyOpsCount === 0) {
    return;
  }

  if (state.flushTimeout) {
    clearTimeout(state.flushTimeout);
    state.flushTimeout = undefined;
  }

  await prisma.document.update({
    where: { id: documentId },
    data: { content: state.content }
  });

  state.dirtyOpsCount = 0;
  if (state.pendingOps.length > 100) {
    state.pendingOps = state.pendingOps.slice(-100);
  }
}

function scheduleFlush(documentId: string) {
  const state = documentStates.get(documentId);
  if (!state) {
    return;
  }

  if (state.dirtyOpsCount >= 30) {
    void flushDocument(documentId);
    return;
  }

  if (!state.flushTimeout) {
    state.flushTimeout = setTimeout(() => {
      void flushDocument(documentId);
    }, 10_000);
  }
}

async function authorizeDocument(socket: Socket, documentId: string) {
  const membership = await prisma.documentUser.findUnique({
    where: {
      documentId_userId: {
        documentId,
        userId: socket.data.user!.id
      }
    }
  });

  if (!membership) {
    throw new Error("Forbidden");
  }

  if (!socket.data.documentRoles) {
    socket.data.documentRoles = new Map();
  }

  socket.data.documentRoles.set(documentId, membership.role);
  return membership.role;
}

function emitPresence(documentId: string) {
  const state = documentStates.get(documentId);
  if (!state || !ioInstance) {
    return;
  }

  ioInstance.to(getDocumentRoom(documentId)).emit("presence-update", {
    users: getPresenceUsers(state)
  });
}

export function createSocketServer(server: HttpServer) {
  const allowedOrigins = getAllowedOrigins();
  const io = new Server(server, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }

        return callback(new Error(`CORS origin not allowed: ${origin}`));
      },
      credentials: true
    }
  });

  io.use((socket, next) => {
    try {
      const token =
        (typeof socket.handshake.auth.token === "string"
          ? socket.handshake.auth.token
          : undefined) ??
        parseCookie(socket.handshake.headers.cookie, "accessToken");

      if (!token || typeof token !== "string") {
        return next(new Error("Missing token"));
      }

      const payload = verifyAccessToken(token);
      socket.data.user = {
        id: payload.id,
        email: payload.email,
        name: socket.handshake.auth.name ?? payload.email
      };
      socket.data.documentRoles = new Map();
      return next();
    } catch {
      return next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("join-document", async ({ documentId }) => {
      try {
        const role = await authorizeDocument(socket, documentId);
        const state = await getOrLoadDocumentState(documentId);
        state.users.set(socket.id, socket.data.user!);
        socket.join(getDocumentRoom(documentId));
        socket.emit("document-state", {
          content: state.content,
          version: state.version,
          role
        });
        emitPresence(documentId);
      } catch (error) {
        socket.emit("error", {
          message: error instanceof Error ? error.message : "Unable to join document"
        });
      }
    });

    socket.on("leave-document", ({ documentId }) => {
      const state = documentStates.get(documentId);
      state?.users.delete(socket.id);
      socket.leave(getDocumentRoom(documentId));
      emitPresence(documentId);
    });

    socket.on("document-operation", async ({ documentId, operation }) => {
      try {
        const role = socket.data.documentRoles?.get(documentId);
        if (role === Role.VIEWER) {
          socket.emit("error", { message: "Viewers cannot edit documents" });
          return;
        }

        const state = await getOrLoadDocumentState(documentId);
        const baseVersion =
          typeof operation?.version === "number" ? operation.version : state.version;
        const pendingOps = state.pendingOps.filter(
          (entry) => entry.appliedVersion > baseVersion
        );
        const normalizedOperation = transformOperation(operation, pendingOps);

        if (
          normalizedOperation.type === "delete" &&
          (normalizedOperation.length ?? 0) <= 0
        ) {
          return;
        }

        state.content = applyOperation(state.content, normalizedOperation);
        state.version += 1;
        state.dirtyOpsCount += 1;

        const broadcastOperation: StoredOperation = {
          ...normalizedOperation,
          version: baseVersion,
          appliedVersion: state.version
        };
        state.pendingOps.push(broadcastOperation);

        io.to(getDocumentRoom(documentId))
          .except(socket.id)
          .emit("document-operation", {
            operation: normalizedOperation,
            version: state.version
          });

        scheduleFlush(documentId);
      } catch {
        socket.emit("error", {
          message: "Unable to apply document operation"
        });
      }
    });

    socket.on("cursor-position", ({ documentId, position, userName }) => {
      socket.to(getDocumentRoom(documentId)).emit("cursor-update", {
        userId: socket.data.user?.id,
        position,
        userName
      });
    });

    socket.on("send-message", async ({ documentId, content }) => {
      try {
        const normalizedContent = String(content ?? "").trim();
        if (!normalizedContent) {
          socket.emit("error", { message: "Message content is required" });
          return;
        }

        const membership = await prisma.documentUser.findUnique({
          where: {
            documentId_userId: {
              documentId,
              userId: socket.data.user!.id
            }
          }
        });

        if (!membership || membership.role === Role.VIEWER) {
          socket.emit("error", {
            message: "Insufficient permissions"
          });
          return;
        }

        const message = await prisma.message.create({
          data: {
            documentId,
            senderId: socket.data.user!.id,
            content: normalizedContent
          },
          include: {
            sender: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        });

        io.to(getDocumentRoom(documentId)).emit("new-message", formatMessage(message));
      } catch {
        socket.emit("error", { message: "Unable to send message" });
      }
    });

    socket.on("disconnect", () => {
      for (const [documentId, state] of documentStates.entries()) {
        if (state.users.delete(socket.id)) {
          emitPresence(documentId);
        }
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getIO() {
  return ioInstance;
}
