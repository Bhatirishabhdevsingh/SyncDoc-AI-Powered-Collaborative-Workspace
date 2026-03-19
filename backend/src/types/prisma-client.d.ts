declare module "@prisma/client" {
  export enum Role {
    OWNER = "OWNER",
    EDITOR = "EDITOR",
    VIEWER = "VIEWER"
  }

  export type User = {
    id: string;
    email: string;
    passwordHash: string;
    name: string;
    createdAt: Date;
  };

  export type Document = {
    id: string;
    title: string;
    content: string;
    ownerId: string;
    createdAt: Date;
    updatedAt: Date;
  };

  export type DocumentUser = {
    id: string;
    documentId: string;
    userId: string;
    role: Role;
    createdAt: Date;
  };

  export type Message = {
    id: string;
    documentId: string;
    senderId: string;
    content: string;
    fileUrl: string | null;
    fileName: string | null;
    createdAt: Date;
  };

  export type RefreshToken = {
    id: string;
    token: string;
    userId: string;
    expiresAt: Date;
    createdAt: Date;
  };

  export class PrismaClient {
    constructor(options?: unknown);
    user: any;
    document: any;
    documentUser: any;
    message: any;
    refreshToken: any;
  }
}
