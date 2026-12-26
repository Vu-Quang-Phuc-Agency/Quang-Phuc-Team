import { after } from "next/server";
import { z } from "zod";
import { ingestCapcutAppTrends } from "@/features/trends/service";
import { queueTrendVideos } from "@/features/trends/video";
import { ingestSchema } from "@/features/trends/schemas";
import { AppError, ERROR_CODES, fail, ok, type ErrorCode } from "@/lib/errors";
import { checkIngestToken } from "@/lib/ingest-token";
import { consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 512 * 1024;
const CALLS_PER_HOUR = 30;
const HOUR_MS = 60 * 60 * 1000;

function reply(body: ReturnType<typeof fail> | ReturnType<typeof ok>, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function error(code: ErrorCode, message?: string, fields?: Record<string, string>) {
  return reply(fail(code, message, fields), ERROR_CODES[code].status);
}

/**
 * CapCut app scanner pushes templates here (docs/04-architecture.md §3.1.1).
 * Off (404) unless TREND_INGEST_TOKEN is set.
 */
export async function POST(request: Request) {
  const key = checkIngestToken(request);
  if (key === "off") return error("NOT_FOUND");
  if (key === "invalid") return error("UNAUTHENTICATED", "Khóa không hợp lệ.");

  const limit = consumeRateLimit("trend-ingest", CALLS_PER_HOUR, HOUR_MS);
  if (!limit.allowed) return error("RATE_LIMITED");

  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return error("VALIDATION_ERROR", "Dữ liệu quá lớn.");
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) return error("VALIDATION_ERROR", "Dữ liệu quá lớn.");

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return error("VALIDATION_ERROR", "Dữ liệu không phải JSON.");
  }
  const parsed = ingestSchema.safeParse(payload);
  if (!parsed.success) {
    return error("VALIDATION_ERROR", z.prettifyError(parsed.error).slice(0, 500));
  }

  try {
    const result = await ingestCapcutAppTrends(parsed.data.items);
    // Pushed templates are published at once: save their videos after the reply.
    after(queueTrendVideos);
    return reply(ok(result));
  } catch (cause) {
    if (cause instanceof AppError) return error(cause.code, cause.message);
    console.error("[trends] ingest failed", cause);
    return error("INTERNAL_ERROR");
  }
}
