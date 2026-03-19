import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { getSupabaseAdmin, getSupabaseAuthUser, syncSupabaseUser } from "../lib/supabase";
import {
  clearAuthCookies,
  getRefreshTokenExpiry,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken
} from "../lib/auth";
import { authenticateToken } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";
import { supabaseExchangeSchema } from "./auth-schemas";

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

export const authRouter = Router();

authRouter.post(
  "/supabase",
  asyncHandler(async (req, res) => {
    if (!getSupabaseAdmin()) {
      return res.status(503).json({
        error: "Service Unavailable",
        message: "Supabase Auth is not configured on the backend"
      });
    }

    const data = supabaseExchangeSchema.parse(req.body);
    const supabaseUser = await getSupabaseAuthUser(data.accessToken);
    const user = await syncSupabaseUser(supabaseUser);
    const accessToken = signAccessToken({ id: user.id, email: user.email });
    const refreshToken = signRefreshToken({ id: user.id, email: user.email });

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt: getRefreshTokenExpiry()
      }
    });

    setAuthCookies(res, accessToken, refreshToken);

    return res.json({ user, accessToken });
  })
);

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email }
    });

    if (existingUser) {
      return res
        .status(409)
        .json({ error: "Conflict", message: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash
      },
      select: {
        id: true,
        name: true,
        email: true
      }
    });

    const accessToken = signAccessToken({ id: user.id, email: user.email });
    const refreshToken = signRefreshToken({ id: user.id, email: user.email });

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt: getRefreshTokenExpiry()
      }
    });

    setAuthCookies(res, accessToken, refreshToken);

    return res.status(201).json({ user, accessToken });
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: data.email }
    });

    if (!user) {
      return res
        .status(401)
        .json({ error: "Unauthorized", message: "Invalid credentials" });
    }

    const isValid = await bcrypt.compare(data.password, user.passwordHash);
    if (!isValid) {
      return res
        .status(401)
        .json({ error: "Unauthorized", message: "Invalid credentials" });
    }

    const accessToken = signAccessToken({ id: user.id, email: user.email });
    const refreshToken = signRefreshToken({ id: user.id, email: user.email });

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt: getRefreshTokenExpiry()
      }
    });

    setAuthCookies(res, accessToken, refreshToken);

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      },
      accessToken
    });
  })
);

authRouter.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.refreshToken ?? req.body?.refreshToken;

    if (!refreshToken) {
      return res
        .status(401)
        .json({ error: "Unauthorized", message: "Missing refresh token" });
    }

    try {
      const payload = verifyRefreshToken(refreshToken);
      const storedToken = await prisma.refreshToken.findUnique({
        where: { token: refreshToken }
      });

      if (!storedToken || storedToken.expiresAt < new Date()) {
        return res
          .status(401)
          .json({ error: "Unauthorized", message: "Refresh token expired" });
      }

      const accessToken = signAccessToken({
        id: payload.id,
        email: payload.email
      });

      setAuthCookies(res, accessToken, refreshToken);
      return res.json({ accessToken });
    } catch {
      return res
        .status(401)
        .json({ error: "Unauthorized", message: "Invalid refresh token" });
    }
  })
);

authRouter.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.refreshToken ?? req.body?.refreshToken;

    if (refreshToken) {
      await prisma.refreshToken.deleteMany({
        where: { token: refreshToken }
      });
    }

    clearAuthCookies(res);
    return res.json({ success: true });
  })
);

authRouter.get(
  "/me",
  authenticateToken,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        name: true,
        email: true
      }
    });

    if (!user) {
      return res
        .status(404)
        .json({ error: "Not Found", message: "User not found" });
    }

    return res.json({ user });
  })
);
