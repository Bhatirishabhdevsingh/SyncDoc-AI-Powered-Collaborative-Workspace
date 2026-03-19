"use client";

export const manualDeployConfig = {
  // Leave both fields empty to use direct Supabase mode.
  // Do NOT put your Supabase URL or Gemini key here.
  // Put your deployed backend API here. Keep `/api` at the end.
  // Example: https://syncdoc-backend.onrender.com/api
  // After Render deploy finishes, paste the backend URL here.
  apiBaseUrl: "",
  // Put your deployed backend root URL here. Do not add `/api` here.
  // Example: https://syncdoc-backend.onrender.com
  // After Render deploy finishes, paste the same backend root URL here.
  socketBaseUrl: ""
};

export const manualDeployExamples = {
  apiBaseUrl: "https://your-backend-domain.com/api",
  socketBaseUrl: "https://your-backend-domain.com"
};
