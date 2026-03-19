"use client";

import { Toaster } from "react-hot-toast";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          className:
            "!rounded-[1.25rem] !border !border-white/70 !bg-white/85 !text-ink !shadow-panel !backdrop-blur",
          success: {
            className:
              "!rounded-[1.25rem] !border !border-emerald-200 !bg-emerald-50/95 !text-emerald-900 !shadow-panel"
          },
          error: {
            className:
              "!rounded-[1.25rem] !border !border-rose-200 !bg-rose-50/95 !text-rose-900 !shadow-panel"
          }
        }}
      />
    </>
  );
}
