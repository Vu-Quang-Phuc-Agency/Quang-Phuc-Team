import "server-only";
import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/errors";

/**
 * "Quét CapCut" coordination (docs/04-architecture.md §3.1.1). The web cannot reach the PC that runs
 * BlueStacks, so a scan station on that PC polls here: it reports BlueStacks/CapCut state and picks up
 * the queued scan. State lives in memory of the single web process; a restart only drops a scan in flight.
 */

export const CAPCUT_SCAN_LIMIT = 10;
const AGENT_ONLINE_MS = 20_000;
const QUEUED_TIMEOUT_MS = 60_000;
const RUNNING_TIMEOUT_MS = 10 * 60_000;
/** Station says it is idle while the scan still runs: give its first busy report this long to arrive. */
const LOST_RESULT_GRACE_MS = 15_000;

export type AgentReport = { bluestacks: boolean; capcut: boolean; busy: boolean };
export type CapcutScanJob = {
  id: string;
  limit: number;
  status: "queued" | "running" | "done" | "failed";
  requestedAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  created: number | null;
  message: string | null;
};
export type CapcutScanState = {
  agent: { online: boolean; bluestacks: boolean; capcut: boolean; seenAt: number | null };
  job: CapcutScanJob | null;
};

type Store = { agent: (AgentReport & { seenAt: number }) | null; job: CapcutScanJob | null };

// Kept on globalThis so dev reloads and separately bundled route/action modules share one store.
const globalStore = globalThis as typeof globalThis & { __capcutAgentStore?: Store };
const store: Store = (globalStore.__capcutAgentStore ??= { agent: null, job: null });

function isOnline(now: number): boolean {
  return store.agent !== null && now - store.agent.seenAt <= AGENT_ONLINE_MS;
}

function finish(job: CapcutScanJob, ok: boolean, message: string, created: number | null, now: number) {
  job.status = ok ? "done" : "failed";
  job.message = message;
  job.created = created;
  job.finishedAt = now;
}

/** Fails a job the station never picked up, or one that has run far too long. */
function expireJob(now: number) {
  const job = store.job;
  if (!job) return;
  if (job.status === "queued" && now - job.requestedAt > QUEUED_TIMEOUT_MS) {
    finish(job, false, "Trạm quét không nhận lệnh. Kiểm tra cửa sổ trạm quét trên máy rồi thử lại.", null, now);
  } else if (job.status === "running" && now - job.requestedAt > RUNNING_TIMEOUT_MS) {
    finish(job, false, "Lượt quét chạy quá 10 phút nên đã bị hủy. Thử quét lại.", null, now);
  }
}

function isActive(job: CapcutScanJob | null): job is CapcutScanJob {
  return job !== null && (job.status === "queued" || job.status === "running");
}

export function getCapcutScanState(now = Date.now()): CapcutScanState {
  expireJob(now);
  const agent = store.agent;
  return {
    agent: {
      online: isOnline(now),
      bluestacks: agent?.bluestacks ?? false,
      capcut: agent?.capcut ?? false,
      seenAt: agent?.seenAt ?? null,
    },
    job: store.job ? { ...store.job } : null,
  };
}

/** Admin pressed "Quét CapCut": check the station first, then queue one scan. */
export function requestCapcutScan(now = Date.now()): CapcutScanJob {
  expireJob(now);
  if (isActive(store.job)) throw new AppError("CONFLICT", "Đang có một lượt quét CapCut. Chờ lượt này xong nhé.");
  if (!isOnline(now)) {
    throw new AppError(
      "CONFLICT",
      "Trạm quét trên máy chưa bật. Bấm đúp “Bat tram quet.bat” trong thư mục Tool CapCut rồi thử lại.",
    );
  }
  if (!store.agent!.bluestacks) {
    throw new AppError("CONFLICT", "BlueStacks chưa mở trên máy quét. Mở BlueStacks rồi bấm Quét CapCut lại.");
  }
  if (store.agent!.busy) throw new AppError("CONFLICT", "Trạm quét đang bận. Chờ một chút rồi thử lại.");

  store.job = {
    id: randomUUID(),
    limit: CAPCUT_SCAN_LIMIT,
    status: "queued",
    requestedAt: now,
    startedAt: null,
    finishedAt: null,
    created: null,
    message: null,
  };
  return { ...store.job };
}

/** The station checks in: record its state and hand over a queued scan exactly once. */
export function agentPoll(report: AgentReport, now = Date.now()): { id: string; limit: number } | null {
  store.agent = { ...report, seenAt: now };
  expireJob(now);
  const job = store.job;
  if (
    job?.status === "running" &&
    !report.busy &&
    job.startedAt !== null &&
    now - job.startedAt > LOST_RESULT_GRACE_MS
  ) {
    finish(
      job,
      false,
      "Máy quét bị mất mạng giữa chừng nên không gửi được kết quả. Kiểm tra mạng máy quét rồi thử lại.",
      null,
      now,
    );
    return null;
  }
  if (!job || job.status !== "queued") return null;
  if (!report.bluestacks) {
    finish(job, false, "BlueStacks vừa bị tắt trên máy quét. Mở lại rồi thử lại.", null, now);
    return null;
  }
  if (report.busy) return null;
  job.status = "running";
  job.startedAt = now;
  return { id: job.id, limit: job.limit };
}

/** The station reports how a scan ended. Unknown or already finished jobs are ignored. */
export function agentFinish(
  id: string,
  result: { ok: boolean; message: string; created: number | null },
  now = Date.now(),
): boolean {
  const job = store.job;
  if (!job || job.id !== id || job.status !== "running") return false;
  finish(job, result.ok, result.message, result.created, now);
  return true;
}

/** Test helper: start from an empty store. */
export function resetCapcutAgentStore() {
  store.agent = null;
  store.job = null;
}
