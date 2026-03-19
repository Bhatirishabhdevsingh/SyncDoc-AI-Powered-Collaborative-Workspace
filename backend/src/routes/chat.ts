import { Role } from "@prisma/client";
import multer from "multer";
import { Router } from "express";
import { authenticateToken } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { prisma } from "../lib/prisma";
import { formatMessage } from "../lib/chat";
import { getStorageProviderLabel, uploadChatAsset } from "../lib/storage";
import { getIO } from "../socket";
import { asyncHandler } from "../utils/async-handler";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype.startsWith("image/") ||
      file.mimetype === "application/pdf"
    ) {
      cb(null, true);
      return;
    }

    cb(new Error("Only images and PDFs are allowed"));
  }
});

export const chatRouter = Router({ mergeParams: true });

chatRouter.use(authenticateToken);

chatRouter.get(
  "/messages",
  requireRole(Role.OWNER, Role.EDITOR, Role.VIEWER),
  asyncHandler(async (req, res) => {
    const parsedLimit = Number(req.query.limit ?? 30);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 50)
      : 30;
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;

    const messages = await prisma.message.findMany({
      where: { documentId: req.params.id },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      ...(cursor
        ? {
            skip: 1,
            cursor: { id: cursor }
          }
        : {}),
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

    const hasMore = messages.length > limit;
    const data = hasMore ? messages.slice(0, limit) : messages;

    return res.json({
      messages: data.map(formatMessage),
      nextCursor: hasMore ? data[data.length - 1]?.id ?? null : null
    });
  })
);

chatRouter.post(
  "/messages",
  requireRole(Role.OWNER, Role.EDITOR),
  asyncHandler(async (req, res) => {
    const content =
      typeof req.body?.content === "string" ? req.body.content.trim() : "";

    if (!content) {
      return res
        .status(400)
        .json({ error: "Bad Request", message: "Message content is required" });
    }

    const message = await prisma.message.create({
      data: {
        documentId: req.params.id,
        senderId: req.user!.id,
        content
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

    const formatted = formatMessage(message);
    getIO()?.to(`doc:${req.params.id}`).emit("new-message", formatted);

    return res.status(201).json(formatted);
  })
);

chatRouter.post(
  "/upload",
  requireRole(Role.OWNER, Role.EDITOR),
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const file = req.file;

    if (!file) {
      return res
        .status(400)
        .json({ error: "Bad Request", message: "File is required" });
    }

    const storageProvider = getStorageProviderLabel();

    if (!storageProvider) {
      return res.status(500).json({
        error: "Configuration Error",
        message: "Supabase Storage or Cloudinary is not configured"
      });
    }

    const uploadResult = await uploadChatAsset(file);

    const message = await prisma.message.create({
      data: {
        documentId: req.params.id,
        senderId: req.user!.id,
        content: "",
        fileUrl: uploadResult.url,
        fileName: file.originalname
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

    const formatted = formatMessage(message);
    getIO()?.to(`doc:${req.params.id}`).emit("new-message", formatted);

    return res.status(201).json(formatted);
  })
);
