import { GoogleGenAI } from "@google/genai";
import { env } from "../env";

let geminiClient: GoogleGenAI | null = null;

export function getGeminiClient() {
  if (!env.GEMINI_API_KEY) {
    throw new Error("Gemini API key is missing");
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }

  return geminiClient;
}
