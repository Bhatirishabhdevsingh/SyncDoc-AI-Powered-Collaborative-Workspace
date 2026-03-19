"use client";

import { manualDeployConfig } from "./manual-deploy-config";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

function trimTrailingSlash(value: string) {
  return value.replace(/\/$/, "");
}

function isLocalHost(hostname: string) {
  return LOCAL_HOSTS.has(hostname);
}

function resolveLocalHostUrl(baseUrl: string) {
  const url = new URL(baseUrl);

  if (typeof window !== "undefined" && isLocalHost(window.location.hostname)) {
    url.hostname = window.location.hostname;
  }

  return trimTrailingSlash(url.toString());
}

function resolveConfiguredUrl(
  configuredUrl: string | undefined,
  localFallbackUrl: string,
  deployedFallbackPath?: string
) {
  const trimmedConfiguredUrl = configuredUrl?.trim();

  if (typeof window === "undefined") {
    return trimTrailingSlash(trimmedConfiguredUrl ?? localFallbackUrl);
  }

  if (trimmedConfiguredUrl) {
    const url = new URL(trimmedConfiguredUrl, window.location.origin);

    if (isLocalHost(url.hostname) && isLocalHost(window.location.hostname)) {
      url.hostname = window.location.hostname;
    }

    return trimTrailingSlash(url.toString());
  }

  if (isLocalHost(window.location.hostname)) {
    return resolveLocalHostUrl(localFallbackUrl);
  }

  if (deployedFallbackPath) {
    return trimTrailingSlash(new URL(deployedFallbackPath, window.location.origin).toString());
  }

  return trimTrailingSlash(window.location.origin);
}

export function getApiBaseUrl() {
  return resolveConfiguredUrl(
    manualDeployConfig.apiBaseUrl || process.env.NEXT_PUBLIC_API_URL,
    "http://localhost:4000/api",
    "/api"
  );
}

export function getSocketBaseUrl() {
  return resolveConfiguredUrl(
    manualDeployConfig.socketBaseUrl || process.env.NEXT_PUBLIC_SOCKET_URL,
    "http://localhost:4000"
  );
}

export function getApiConnectionHelp() {
  if (typeof window === "undefined") {
    return "Set your backend URL in frontend/src/lib/manual-deploy-config.ts or NEXT_PUBLIC_API_URL.";
  }

  if (manualDeployConfig.apiBaseUrl.trim()) {
    return "Check the URL in frontend/src/lib/manual-deploy-config.ts and make sure the backend allows your frontend origin.";
  }

  if (process.env.NEXT_PUBLIC_API_URL?.trim()) {
    return "Check that NEXT_PUBLIC_API_URL points to your deployed backend /api endpoint and that the backend allows your frontend origin.";
  }

  if (isLocalHost(window.location.hostname)) {
    return "Start the backend on port 4000 or set the backend URL in frontend/src/lib/manual-deploy-config.ts.";
  }

  return "Set the backend URL in frontend/src/lib/manual-deploy-config.ts, or serve the backend behind the same domain under /api.";
}
