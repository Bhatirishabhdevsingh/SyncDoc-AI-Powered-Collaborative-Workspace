"use client";

import {
  directCreateDocument,
  directDeleteDocument,
  directFetchCurrentUser,
  directFetchDocument,
  directFetchDocuments,
  directFetchMessages,
  directRemoveMember,
  directSendMessage,
  directShareDocument,
  directUpdateDocument,
  directUpdateMemberRole,
  directUploadFile
} from "./supabase-direct-api";
import type { ChatMessage, DocumentDetail, DocumentMember, DocumentSummary, User } from "./types";
import { getApiBaseUrl, getApiConnectionHelp } from "./runtime-config";
import {
  getSupabaseAccessToken,
  getSupabaseSession,
  isDirectSupabaseMode,
  isSupabaseAuthEnabled,
  signOutSupabase
} from "./supabase";
import { useAuthStore } from "@/store/auth-store";

type FetchOptions = RequestInit & {
  skipJson?: boolean;
  skipAuthRetry?: boolean;
};

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

async function fetchWithDeploymentHint(input: string, init: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Unable to reach the API. ${getApiConnectionHelp()}`);
    }

    throw error;
  }
}

function getAccessToken() {
  return useAuthStore.getState().accessToken;
}

function getDirectAppApiUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (typeof window === "undefined") {
    return `/api${normalizedPath}`;
  }

  return new URL(`/api${normalizedPath}`, window.location.origin).toString();
}

function setAccessToken(token: string | null) {
  useAuthStore.getState().setAccessToken(token);
}

function clearAuthState() {
  useAuthStore.getState().clearAuth();
}

async function refreshAccessToken() {
  if (isDirectSupabaseMode()) {
    const session = await getSupabaseSession();
    const accessToken = session?.access_token ?? null;

    if (!accessToken) {
      clearAuthState();
      return null;
    }

    setAccessToken(accessToken);
    return accessToken;
  }

  const refreshed = await fetchWithDeploymentHint(getApiUrl("/auth/refresh"), {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({})
  });

  if (!refreshed.ok) {
    if (isSupabaseAuthEnabled()) {
      try {
        const supabaseAccessToken = await getSupabaseAccessToken();

        if (supabaseAccessToken) {
          const exchanged = await exchangeSupabaseSession(supabaseAccessToken);
          useAuthStore.getState().setAuth(exchanged);
          return exchanged.accessToken;
        }
      } catch {
        // Fall through to the normal auth clear path below.
      }
    }

    clearAuthState();
    return null;
  }

  const data = (await refreshed.json().catch(() => null)) as
    | { accessToken?: string }
    | null;

  if (!data?.accessToken) {
    clearAuthState();
    return null;
  }

  setAccessToken(data.accessToken);
  return data.accessToken;
}

export function getApiUrl(path: string) {
  return `${getApiBaseUrl()}${path}`;
}

export async function apiFetch<T>(path: string, options: FetchOptions = {}) {
  const { skipJson, skipAuthRetry, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers ?? {});
  const accessToken = getAccessToken();

  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  if (!(fetchOptions.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response = await fetchWithDeploymentHint(getApiUrl(path), {
    ...fetchOptions,
    credentials: "include",
    headers
  });

  if (response.status === 401 && !skipAuthRetry && !path.startsWith("/auth/")) {
    const refreshedToken = await refreshAccessToken();

    if (refreshedToken) {
      const retryHeaders = new Headers(fetchOptions.headers ?? {});
      retryHeaders.set("Authorization", `Bearer ${refreshedToken}`);
      if (!(fetchOptions.body instanceof FormData) && !retryHeaders.has("Content-Type")) {
        retryHeaders.set("Content-Type", "application/json");
      }

      response = await fetchWithDeploymentHint(getApiUrl(path), {
        ...fetchOptions,
        credentials: "include",
        headers: retryHeaders
      });
    }
  }

  if (skipJson) {
    return response as T;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      clearAuthState();
    }

    throw new ApiError(
      data?.message ?? "Request failed",
      response.status,
      data
    );
  }

  return data as T;
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
}) {
  if (isDirectSupabaseMode()) {
    throw new Error("Direct Supabase mode uses Supabase Auth from the form flow.");
  }

  return apiFetch<{ user: User; accessToken: string }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function loginUser(payload: { email: string; password: string }) {
  if (isDirectSupabaseMode()) {
    throw new Error("Direct Supabase mode uses Supabase Auth from the form flow.");
  }

  return apiFetch<{ user: User; accessToken: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function refreshSession() {
  if (isDirectSupabaseMode()) {
    const session = await getSupabaseSession();
    const accessToken = session?.access_token ?? null;

    if (!accessToken) {
      throw new Error("Please sign in again.");
    }

    setAccessToken(accessToken);
    return { accessToken };
  }

  return apiFetch<{ accessToken: string }>("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({}),
    skipAuthRetry: true
  });
}

export async function exchangeSupabaseSession(accessToken: string) {
  if (isDirectSupabaseMode()) {
    const response = await directFetchCurrentUser();

    return {
      user: response.user,
      accessToken: accessToken || response.accessToken || ""
    };
  }

  return apiFetch<{ user: User; accessToken: string }>("/auth/supabase", {
    method: "POST",
    body: JSON.stringify({ accessToken }),
    skipAuthRetry: true
  });
}

export async function apiStream(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers ?? {});
  const requestUrl = isDirectSupabaseMode() ? getDirectAppApiUrl(path) : getApiUrl(path);
  const accessToken = getAccessToken() ?? (isDirectSupabaseMode() ? await getSupabaseAccessToken() : null);

  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response = await fetchWithDeploymentHint(requestUrl, {
    ...options,
    credentials: "include",
    headers
  });

  if (response.status === 401 && !path.startsWith("/auth/")) {
    const refreshedToken = await refreshAccessToken();

    if (refreshedToken) {
      const retryHeaders = new Headers(options.headers ?? {});
      retryHeaders.set("Authorization", `Bearer ${refreshedToken}`);
      if (!(options.body instanceof FormData) && !retryHeaders.has("Content-Type")) {
        retryHeaders.set("Content-Type", "application/json");
      }

      response = await fetchWithDeploymentHint(requestUrl, {
        ...options,
        credentials: "include",
        headers: retryHeaders
      });
    }
  }

  return response;
}

export async function fetchCurrentUser() {
  if (isDirectSupabaseMode()) {
    const response = await directFetchCurrentUser();
    if (response.accessToken) {
      setAccessToken(response.accessToken);
    }
    return { user: response.user };
  }

  return apiFetch<{ user: User }>("/auth/me");
}

export async function logoutUser() {
  try {
    if (isDirectSupabaseMode()) {
      return { success: true };
    }

    return await apiFetch<{ success: boolean }>("/auth/logout", {
      method: "POST",
      body: JSON.stringify({})
    });
  } finally {
    clearAuthState();
    await signOutSupabase().catch(() => undefined);
  }
}

export async function fetchDocuments() {
  if (isDirectSupabaseMode()) {
    return directFetchDocuments();
  }

  return apiFetch<DocumentSummary[]>("/documents");
}

export async function createDocument(title?: string) {
  if (isDirectSupabaseMode()) {
    return directCreateDocument(title);
  }

  return apiFetch<{ id: string; title: string; ownerId: string; content: string }>(
    "/documents",
    {
      method: "POST",
      body: JSON.stringify(title ? { title } : {})
    }
  );
}

export async function fetchDocument(documentId: string) {
  if (isDirectSupabaseMode()) {
    return directFetchDocument(documentId);
  }

  return apiFetch<DocumentDetail>(`/documents/${documentId}`);
}

export async function updateDocument(
  documentId: string,
  payload: { title?: string; content?: string }
) {
  if (isDirectSupabaseMode()) {
    return directUpdateDocument(documentId, payload);
  }

  return apiFetch<DocumentDetail | { id: string; title: string; content: string }>(
    `/documents/${documentId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload)
    }
  );
}

export async function deleteDocument(documentId: string) {
  if (isDirectSupabaseMode()) {
    return directDeleteDocument(documentId);
  }

  return apiFetch<{ success: boolean }>(`/documents/${documentId}`, {
    method: "DELETE"
  });
}

export async function shareDocument(
  documentId: string,
  payload: { email: string; role: "EDITOR" | "VIEWER" }
) {
  if (isDirectSupabaseMode()) {
    return directShareDocument(documentId, payload);
  }

  return apiFetch<DocumentMember>(`/documents/${documentId}/share`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function updateMemberRole(
  documentId: string,
  userId: string,
  payload: { role: "EDITOR" | "VIEWER" }
) {
  if (isDirectSupabaseMode()) {
    return directUpdateMemberRole(documentId, userId, payload);
  }

  return apiFetch<DocumentMember>(`/documents/${documentId}/members/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export async function removeMember(documentId: string, userId: string) {
  if (isDirectSupabaseMode()) {
    return directRemoveMember(documentId, userId);
  }

  return apiFetch<{ success: boolean }>(`/documents/${documentId}/members/${userId}`, {
    method: "DELETE"
  });
}

export async function fetchMessages(documentId: string, cursor?: string | null) {
  if (isDirectSupabaseMode()) {
    return directFetchMessages(documentId, cursor);
  }

  const params = new URLSearchParams();
  params.set("limit", "30");
  if (cursor) {
    params.set("cursor", cursor);
  }

  return apiFetch<{ messages: ChatMessage[]; nextCursor: string | null }>(
    `/documents/${documentId}/messages?${params.toString()}`
  );
}

export async function sendMessage(documentId: string, content: string) {
  if (isDirectSupabaseMode()) {
    return directSendMessage(documentId, content);
  }

  return apiFetch<ChatMessage>(`/documents/${documentId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content })
  });
}

export async function uploadFile(documentId: string, file: File) {
  if (isDirectSupabaseMode()) {
    return directUploadFile(documentId, file);
  }

  const formData = new FormData();
  formData.append("file", file);

  return apiFetch<ChatMessage>(`/documents/${documentId}/upload`, {
    method: "POST",
    body: formData,
    skipJson: false
  });
}
