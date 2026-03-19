import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";

export function requireRole(...roles: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res
          .status(401)
          .json({ error: "Unauthorized", message: "Missing authenticated user" });
      }

      const documentId = req.params.id;
      const membership = await prisma.documentUser.findUnique({
        where: {
          documentId_userId: {
            documentId,
            userId: req.user.id
          }
        }
      });

      if (!membership || !roles.includes(membership.role)) {
        return res.status(403).json({
          error: "Forbidden",
          message: "Insufficient permissions"
        });
      }

      req.docRole = membership.role;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

