"use client";

import { io, type Socket } from "socket.io-client";
import { getSocketBaseUrl } from "./runtime-config";
import type { TextOperation } from "./types";

let socket: Socket | null = null;

export function createSocket(accessToken: string, name?: string) {
  if (socket?.connected) {
    return socket;
  }

  socket = io(getSocketBaseUrl(), {
    auth: {
      token: accessToken,
      name
    },
    withCredentials: true,
    transports: ["websocket"]
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

export function emitDocumentOperation(documentId: string, operation: TextOperation) {
  socket?.emit("document-operation", { documentId, operation });
}
