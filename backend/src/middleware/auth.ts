import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../lib/auth";

export function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : undefined;
  const token = bearerToken ?? req.cookies?.accessToken;

  if (!token) {
    return res.status(401).json({ error: "Unauthorized", message: "Missing token" });
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.id, email: payload.email };
    return next();
  } catch {
    return res
      .status(401)
      .json({ error: "Unauthorized", message: "Invalid or expired token" });
  }
}

