"use client";

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { manualDeployConfig } from "./manual-deploy-config";

type SupabaseCredentials = {
  email: string;
  password: string;
};

type SupabaseRegisterPayload = SupabaseCredentials & {
  name: string;
};

let supabaseClient: SupabaseClient | null = null;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function isSupabaseAuthEnabled() {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export function isDirectSupabaseMode() {
  return (
    isSupabaseAuthEnabled() &&
    !manualDeployConfig.apiBaseUrl.trim() &&
    !(process.env.NEXT_PUBLIC_API_URL?.trim())
  );
}

export function getSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Supabase Auth is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true
      }
    });
  }

  return supabaseClient;
}

export async function signInWithSupabase(payload: SupabaseCredentials) {
  const { data, error } = await getSupabaseClient().auth.signInWithPassword(payload);

  if (error) {
    throw new Error(error.message);
  }

  if (!data.session) {
    throw new Error("Unable to create a Supabase session");
  }

  return data.session;
}

export async function signUpWithSupabase(payload: SupabaseRegisterPayload) {
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: payload.email,
    password: payload.password,
    options: {
      data: {
        name: payload.name
      }
    }
  });

  if (error) {
    throw new Error(error.message);
  }

  return data.session;
}

export async function getSupabaseSession() {
  if (!isSupabaseAuthEnabled()) {
    return null;
  }

  const { data, error } = await getSupabaseClient().auth.getSession();

  if (error) {
    throw new Error(error.message);
  }

  return data.session;
}

export async function getSupabaseAccessToken() {
  const session = await getSupabaseSession();
  return session?.access_token ?? null;
}

export async function signOutSupabase() {
  if (!isSupabaseAuthEnabled()) {
    return;
  }

  const { error } = await getSupabaseClient().auth.signOut();

  if (error) {
    throw new Error(error.message);
  }
}

export type { Session };
