import type { Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";

const ACCESS_TOKEN_AGE_MS = 15 * 60 * 1000;
const REFRESH_TOKEN_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type TokenPayload = {
  id: string;
  email: string;
};

export function signAccessToken(payload: TokenPayload) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "15m" });
}

export function signRefreshToken(payload: TokenPayload) {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: "7d" });
}

export function verifyAccessToken(token: string) {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

export function verifyRefreshToken(token: string) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload;
}

export function getRefreshTokenExpiry() {
  return new Date(Date.now() + REFRESH_TOKEN_AGE_MS);
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string
) {
  const baseCookie = {
    httpOnly: true,
    secure: env.NODE_ENV === "production" || env.COOKIE_SAME_SITE === "none",
    sameSite: env.COOKIE_SAME_SITE,
    domain: env.NODE_ENV === "production" ? env.COOKIE_DOMAIN : undefined
  };

  res.cookie("accessToken", accessToken, {
    ...baseCookie,
    maxAge: ACCESS_TOKEN_AGE_MS
  });
  res.cookie("refreshToken", refreshToken, {
    ...baseCookie,
    maxAge: REFRESH_TOKEN_AGE_MS
  });
}

export function clearAuthCookies(res: Response) {
  const baseCookie = {
    httpOnly: true,
    secure: env.NODE_ENV === "production" || env.COOKIE_SAME_SITE === "none",
    sameSite: env.COOKIE_SAME_SITE,
    domain: env.NODE_ENV === "production" ? env.COOKIE_DOMAIN : undefined
  };

  res.clearCookie("accessToken", baseCookie);
  res.clearCookie("refreshToken", baseCookie);
}
