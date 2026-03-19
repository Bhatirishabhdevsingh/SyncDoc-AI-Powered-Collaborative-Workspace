import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
    "./src/store/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#eef2f7",
        panel: "#ffffff",
        ink: "#111827",
        muted: "#6b7280",
        line: "#d7dee8",
        accent: "#4f46e5",
        accentSoft: "#e0e7ff"
      },
      boxShadow: {
        panel: "0 18px 40px rgba(15, 23, 42, 0.08)"
      },
      animation: {
        "pulse-slow": "pulse 1.8s ease-in-out infinite"
      }
    }
  },
  plugins: []
};

export default config;

