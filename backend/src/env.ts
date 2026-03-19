import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const cookieSameSiteSchema = z.enum(["lax", "none", "strict"]);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://postgres:postgres@localhost:5432/syncdoc"),
  JWT_SECRET: z.string().min(1).default("development-jwt-secret"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(1)
    .default("development-refresh-secret"),
  COOKIE_DOMAIN: z.string().optional(),
  COOKIE_SAME_SITE: cookieSameSiteSchema.optional(),
  FRONTEND_URL: z.string().url().default("http://localhost:3000"),
  FRONTEND_URLS: z.string().optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default("syncdoc-uploads"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GOOGLE_GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash")
});

const parsedEnv = envSchema.parse(process.env);

export const env = {
  ...parsedEnv,
  COOKIE_DOMAIN: parsedEnv.COOKIE_DOMAIN?.trim() || undefined,
  COOKIE_SAME_SITE:
    parsedEnv.COOKIE_SAME_SITE ?? (parsedEnv.NODE_ENV === "production" ? "none" : "lax"),
  FRONTEND_URLS:
    parsedEnv.FRONTEND_URLS?.split(",")
      .map((value) => value.trim())
      .filter(Boolean) ?? [],
  GEMINI_API_KEY: parsedEnv.GEMINI_API_KEY ?? parsedEnv.GOOGLE_GEMINI_API_KEY
};
