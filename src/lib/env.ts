import "server-only";
import { z } from "zod";

const envSchema = z.object({
  DB_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  STORAGE_DRIVER: z.enum(["local", "r2"]).default("local"),
  TIKTOK_PROVIDER: z.enum(["free", "paid"]).default("free"),
  // Bearer key for /api/trends/ingest (CapCut app scanner). Unset or empty turns the route off.
  TREND_INGEST_TOKEN: z.preprocess((value) => (value === "" ? undefined : value), z.string().min(32).optional()),
  // Gemini API key for the trend scan (docs/04-architecture.md §3.1.2). Unset turns the Gemini source off.
  GEMINI_API_KEY: z.preprocess((value) => (value === "" ? undefined : value), z.string().min(10).optional()),
  // 2.5 Flash is the only family with free Google Search grounding.
  GEMINI_MODEL: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z
      .string()
      .regex(/^[a-z0-9.-]+$/)
      .default("gemini-2.5-flash"),
  ),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
