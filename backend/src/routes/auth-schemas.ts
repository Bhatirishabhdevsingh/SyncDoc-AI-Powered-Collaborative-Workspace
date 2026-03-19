import { z } from "zod";

export const supabaseExchangeSchema = z.object({
  accessToken: z.string().min(1, "Supabase access token is required")
});
