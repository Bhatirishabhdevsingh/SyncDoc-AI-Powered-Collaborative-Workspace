import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { authenticateToken } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/async-handler";

const createDocumentSchema = z.object({
  title: z.string().min(1).max(120).optional()
});

const updateDocumentSchema = z
  .object({
    title: z.string().min(1).max(120).optional(),
    content: z.string().optional()
  })
  .refine((value) => value.title !== undefined || value.content !== undefined, {
    message: "At least one field must be provided"
  });

const shareSchema = z.object({
  email: z.string().email(),
  role: z.union([z.literal(Role.EDITOR), z.literal(Role.VIEWER)])
});

const updateMemberSchema = z.object({
  role: z.union([z.literal(Role.EDITOR), z.literal(Role.VIEWER)])
});

export const documentsRouter = Router();

documentsRouter.use(authenticateToken);

documentsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const documents = await prisma.document.findMany({
      where: {
        users: {
          some: {
            userId: req.user!.id
          }
        }
      },
      include: {
        users: {
          where: {
            userId: req.user!.id
          },
          select: { role: true }
        }
      },
      orderBy: { updatedAt: "desc" }
    });

    return res.json(
      documents.map((document: any) => ({
        id: document.id,
        title: document.title,
        updatedAt: document.updatedAt,
        ownerId: document.ownerId,
        role: document.users[0]?.role ?? Role.VIEWER
      }))
    );
  })
);

documentsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = createDocumentSchema.parse(req.body);
    const document = await prisma.document.create({
      data: {
        title: data.title ?? "Untitled Document",
        ownerId: req.user!.id,
        users: {
          create: {
            userId: req.user!.id,
            role: Role.OWNER
          }
        }
      }
    });

    return res.status(201).json(document);
  })
);

documentsRouter.get(
  "/:id",
  requireRole(Role.OWNER, Role.EDITOR, Role.VIEWER),
  asyncHandler(async (req, res) => {
    const document = await prisma.document.findUnique({
      where: { id: req.params.id },
      include: {
        users: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          },
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!document) {
      return res.status(404).json({ error: "Not Found", message: "Document not found" });
    }

    return res.json({
      id: document.id,
      title: document.title,
      content: document.content,
      ownerId: document.ownerId,
      members: document.users.map((member: any) => ({
        userId: member.user.id,
        email: member.user.email,
        name: member.user.name,
        role: member.role
      }))
    });
  })
);

documentsRouter.patch(
  "/:id",
  requireRole(Role.OWNER, Role.EDITOR),
  asyncHandler(async (req, res) => {
    const data = updateDocumentSchema.parse(req.body);
    const document = await prisma.document.update({
      where: { id: req.params.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.content !== undefined ? { content: data.content } : {})
      }
    });

    return res.json(document);
  })
);

documentsRouter.delete(
  "/:id",
  requireRole(Role.OWNER),
  asyncHandler(async (req, res) => {
    await prisma.document.delete({
      where: { id: req.params.id }
    });

    return res.json({ success: true });
  })
);

documentsRouter.post(
  "/:id/share",
  requireRole(Role.OWNER),
  asyncHandler(async (req, res) => {
    const data = shareSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: data.email }
    });

    if (!user) {
      return res.status(404).json({ error: "Not Found", message: "User not found" });
    }

    const document = await prisma.document.findUnique({
      where: { id: req.params.id }
    });

    if (!document) {
      return res.status(404).json({ error: "Not Found", message: "Document not found" });
    }

    if (user.id === document.ownerId) {
      return res
        .status(400)
        .json({ error: "Bad Request", message: "Owner role cannot be changed" });
    }

    const member = await prisma.documentUser.upsert({
      where: {
        documentId_userId: {
          documentId: req.params.id,
          userId: user.id
        }
      },
      update: { role: data.role },
      create: {
        documentId: req.params.id,
        userId: user.id,
        role: data.role
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true
          }
        }
      }
    });

    return res.status(201).json({
      userId: member.user.id,
      email: member.user.email,
      name: member.user.name,
      role: member.role
    });
  })
);

documentsRouter.patch(
  "/:id/members/:userId",
  requireRole(Role.OWNER),
  asyncHandler(async (req, res) => {
    const data = updateMemberSchema.parse(req.body);
    const document = await prisma.document.findUnique({
      where: { id: req.params.id }
    });

    if (!document) {
      return res.status(404).json({ error: "Not Found", message: "Document not found" });
    }

    if (req.params.userId === document.ownerId) {
      return res
        .status(400)
        .json({ error: "Bad Request", message: "Owner role cannot be modified" });
    }

    const member = await prisma.documentUser.update({
      where: {
        documentId_userId: {
          documentId: req.params.id,
          userId: req.params.userId
        }
      },
      data: {
        role: data.role
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true
          }
        }
      }
    });

    return res.json({
      userId: member.user.id,
      email: member.user.email,
      name: member.user.name,
      role: member.role
    });
  })
);

documentsRouter.delete(
  "/:id/members/:userId",
  requireRole(Role.OWNER),
  asyncHandler(async (req, res) => {
    const document = await prisma.document.findUnique({
      where: { id: req.params.id }
    });

    if (!document) {
      return res.status(404).json({ error: "Not Found", message: "Document not found" });
    }

    if (req.params.userId === document.ownerId) {
      return res
        .status(400)
        .json({ error: "Bad Request", message: "Owner membership cannot be removed" });
    }

    await prisma.documentUser.delete({
      where: {
        documentId_userId: {
          documentId: req.params.id,
          userId: req.params.userId
        }
      }
    });

    return res.json({ success: true });
  })
);
