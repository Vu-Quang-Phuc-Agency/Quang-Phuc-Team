import { z } from "zod";
import { agentFinish } from "@/features/trends/capcut-agent";
import { agentFinishSchema } from "@/features/trends/schemas";
import { ERROR_CODES, fail, ok, type ErrorCode } from "@/lib/errors";
import { checkIngestToken } from "@/lib/ingest-token";

export const dynamic = "force-dynamic";

function error(code: ErrorCode, message?: string) {
  return Response.json(fail(code, message), {
    status: ERROR_CODES[code].status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** Scan station reports how a "Quét CapCut" scan ended (docs/04-architecture.md §3.1.1). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const key = checkIngestToken(request);
  if (key === "off") return error("NOT_FOUND");
  if (key === "invalid") return error("UNAUTHENTICATED", "Khóa không hợp lệ.");

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return error("NOT_FOUND");
  const parsed = agentFinishSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("VALIDATION_ERROR");
  if (!agentFinish(id, parsed.data)) return error("NOT_FOUND", "Lệnh quét này không còn chờ kết quả.");
  return Response.json(ok({ recorded: true }), { headers: { "Cache-Control": "no-store" } });
}
