"use client";

import { create } from "zustand";
import type { DocumentMember, DocumentSummary, PresenceUser } from "@/lib/types";

type WorkspaceState = {
  documents: DocumentSummary[];
  members: DocumentMember[];
  activeUsers: PresenceUser[];
  setDocuments: (documents: DocumentSummary[]) => void;
  upsertDocument: (document: DocumentSummary) => void;
  removeDocument: (documentId: string) => void;
  setMembers: (members: DocumentMember[]) => void;
  setActiveUsers: (users: PresenceUser[]) => void;
};

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  documents: [],
  members: [],
  activeUsers: [],
  setDocuments: (documents) => set({ documents }),
  upsertDocument: (document) =>
    set((state) => {
      const existingIndex = state.documents.findIndex((entry) => entry.id === document.id);
      if (existingIndex === -1) {
        return { documents: [document, ...state.documents] };
      }

      const next = [...state.documents];
      next[existingIndex] = document;
      return { documents: next };
    }),
  removeDocument: (documentId) =>
    set((state) => ({
      documents: state.documents.filter((document) => document.id !== documentId)
    })),
  setMembers: (members) => set({ members }),
  setActiveUsers: (activeUsers) => set({ activeUsers })
}));

