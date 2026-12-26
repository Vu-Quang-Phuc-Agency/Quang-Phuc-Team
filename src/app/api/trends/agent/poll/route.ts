import { agentPoll } from "@/features/trends/capcut-agent";
import { agentPollSchema } from "@/features/trends/schemas";
import { ERROR_CODES, fail, ok, type ErrorCode } from "@/lib/errors";
import { checkIngestToken } from "@/lib/ingest-token";
import { consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// The station checks in about every 5 seconds; this leaves room for retries.
const CALLS_PER_HOUR = 2_000;
const HOUR_MS = 60 * 60 * 1000;

function error(code: ErrorCode, message?: string) {
  return Response.json(fail(code, message), {
    status: ERROR_CODES[code].status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** Scan station check-in: reports BlueStacks/CapCut state, receives a queued scan (docs/04-architecture.md §3.1.1). */
export async function POST(request: Request) {
  const key = checkIngestToken(request);
  if (key === "off") return error("NOT_FOUND");
  if (key === "invalid") return error("UNAUTHENTICATED", "Khóa không hợp lệ.");
  if (!consumeRateLimit("trend-agent-poll", CALLS_PER_HOUR, HOUR_MS).allowed) return error("RATE_LIMITED");

  const parsed = agentPollSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("VALIDATION_ERROR");
  return Response.json(ok({ job: agentPoll(parsed.data) }), { headers: { "Cache-Control": "no-store" } });
}
