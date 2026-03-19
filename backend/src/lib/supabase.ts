import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { createClient, type SupabaseClient, type User as SupabaseAuthUser } from "@supabase/supabase-js";
import { env } from "../env";
import { prisma } from "./prisma";

type SyncedUser = {
  id: string;
  name: string;
  email: string;
};

let supabaseAdmin: SupabaseClient | null = null;

export function getSupabaseAdmin() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  if (!supabaseAdmin) {
    supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }

  return supabaseAdmin;
}

function getDisplayName(user: SupabaseAuthUser) {
  const candidates = [
    typeof user.user_metadata?.name === "string" ? user.user_metadata.name : null,
    typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null,
    typeof user.user_metadata?.user_name === "string" ? user.user_metadata.user_name : null,
    user.email?.split("@")[0] ?? null
  ];

  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) {
      return trimmed.slice(0, 120);
    }
  }

  return "Workspace Member";
}

export async function getSupabaseAuthUser(accessToken: string) {
  const supabase = getSupabaseAdmin();

  if (!supabase) {
    throw new Error("Supabase Auth is not configured on the backend");
  }

  const { data, error } = await supabase.auth.getUser(accessToken);

  if (error || !data.user) {
    throw new Error(error?.message ?? "Invalid Supabase session");
  }

  if (!data.user.email) {
    throw new Error("Supabase account is missing an email address");
  }

  return data.user;
}

export async function syncSupabaseUser(user: SupabaseAuthUser): Promise<SyncedUser> {
  const email = user.email;

  if (!email) {
    throw new Error("Supabase account is missing an email address");
  }

  const name = getDisplayName(user);
  const existing = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true
    }
  });

  if (existing) {
    if (existing.name !== name) {
      return prisma.user.update({
        where: { email },
        data: { name },
        select: {
          id: true,
          name: true,
          email: true
        }
      });
    }

    return existing;
  }

  const passwordHash = await bcrypt.hash(`${user.id}:${email}:${randomUUID()}`, 12);

  return prisma.user.create({
    data: {
      email,
      name,
      passwordHash
    },
    select: {
      id: true,
      name: true,
      email: true
    }
  });
}
