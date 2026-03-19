"use client";

import { exchangeSupabaseSession, fetchCurrentUser, refreshSession } from "./api";
import { getSupabaseAccessToken, getSupabaseSession, isDirectSupabaseMode, isSupabaseAuthEnabled } from "./supabase";
import { useAuthStore } from "@/store/auth-store";

export async function ensureSession() {
  const authStore = useAuthStore.getState();
  let accessToken = authStore.accessToken;

  if (isDirectSupabaseMode()) {
    const session = await getSupabaseSession();

    if (!session?.access_token) {
      throw new Error("Please sign in again.");
    }

    accessToken = session.access_token;
    authStore.setAccessToken(accessToken);

    const currentUser = await fetchCurrentUser();
    authStore.setUser(currentUser.user);

    return {
      user: currentUser.user,
      accessToken
    };
  }

  if (!accessToken) {
    try {
      const refreshed = await refreshSession();
      accessToken = refreshed.accessToken;
      authStore.setAccessToken(accessToken);
    } catch (error) {
      if (!isSupabaseAuthEnabled()) {
        throw error;
      }

      const supabaseAccessToken = await getSupabaseAccessToken();
      if (!supabaseAccessToken) {
        throw error;
      }

      const exchanged = await exchangeSupabaseSession(supabaseAccessToken);
      authStore.setAuth(exchanged);
      accessToken = exchanged.accessToken;
    }
  }

  if (!useAuthStore.getState().user) {
    const currentUser = await fetchCurrentUser();
    useAuthStore.getState().setUser(currentUser.user);
  }

  return {
    user: useAuthStore.getState().user,
    accessToken: useAuthStore.getState().accessToken
  };
}
