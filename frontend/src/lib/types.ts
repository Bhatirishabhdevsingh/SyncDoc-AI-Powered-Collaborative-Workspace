export type Role = "OWNER" | "EDITOR" | "VIEWER";

export type User = {
  id: string;
  name: string;
  email: string;
};

export type DocumentSummary = {
  id: string;
  title: string;
  updatedAt: string;
  ownerId: string;
  role: Role;
};

export type DocumentMember = {
  userId: string;
  name: string;
  email: string;
  role: Role;
};

export type DocumentDetail = {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  members: DocumentMember[];
};

export type ChatMessage = {
  id: string;
  content: string;
  fileUrl: string | null;
  fileName: string | null;
  createdAt: string;
  sender: User | null;
  status?: "sending";
};

export type PresenceUser = User;

export type TextOperation = {
  type: "insert" | "delete";
  position: number;
  text?: string;
  length?: number;
  version: number;
};

