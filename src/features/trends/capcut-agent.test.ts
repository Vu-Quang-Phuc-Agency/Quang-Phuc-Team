import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  agentFinish,
  agentPoll,
  CAPCUT_SCAN_LIMIT,
  getCapcutScanState,
  requestCapcutScan,
  resetCapcutAgentStore,
} from "./capcut-agent";

const READY = { bluestacks: true, capcut: true, busy: false };
const T0 = 1_000_000;

describe("capcut scan station", () => {
  beforeEach(() => resetCapcutAgentStore());

  it("refuses when the station has not checked in recently", () => {
    expect(() => requestCapcutScan(T0)).toThrow(/Trạm quét trên máy chưa bật/);
    agentPoll(READY, T0);
    expect(() => requestCapcutScan(T0 + 21_000)).toThrow(/Trạm quét trên máy chưa bật/);
  });

  it("refuses when BlueStacks is closed, but not when only CapCut is closed", () => {
    agentPoll({ bluestacks: false, capcut: false, busy: false }, T0);
    expect(() => requestCapcutScan(T0 + 1)).toThrow(/BlueStacks chưa mở/);
    agentPoll({ bluestacks: true, capcut: false, busy: false }, T0 + 2);
    expect(requestCapcutScan(T0 + 3).status).toBe("queued");
  });

  it("hands a queued scan to the station once, then records the result", () => {
    agentPoll(READY, T0);
    const job = requestCapcutScan(T0 + 1);
    expect(job.limit).toBe(CAPCUT_SCAN_LIMIT);
    expect(() => requestCapcutScan(T0 + 2)).toThrow(/Đang có một lượt quét/);

    expect(agentPoll(READY, T0 + 3)).toEqual({ id: job.id, limit: CAPCUT_SCAN_LIMIT });
    expect(agentPoll({ ...READY, busy: true }, T0 + 4)).toBeNull();
    expect(getCapcutScanState(T0 + 5).job?.status).toBe("running");

    expect(agentFinish(job.id, { ok: true, message: "Xong", created: 4 }, T0 + 6)).toBe(true);
    expect(agentFinish(job.id, { ok: true, message: "Lặp", created: 9 }, T0 + 7)).toBe(false);
    const state = getCapcutScanState(T0 + 8);
    expect(state.job).toMatchObject({ status: "done", created: 4, message: "Xong" });
    agentPoll(READY, T0 + 9);
    expect(requestCapcutScan(T0 + 10).status).toBe("queued");
  });

  it("fails a scan the station never picks up", () => {
    agentPoll(READY, T0);
    requestCapcutScan(T0);
    expect(getCapcutScanState(T0 + 61_000).job?.status).toBe("failed");
  });

  it("fails a queued scan when BlueStacks closes before pickup", () => {
    agentPoll(READY, T0);
    requestCapcutScan(T0);
    expect(agentPoll({ bluestacks: false, capcut: false, busy: false }, T0 + 1)).toBeNull();
    expect(getCapcutScanState(T0 + 2).job).toMatchObject({ status: "failed" });
  });

  it("scans 10 templates and times out a running scan after 10 minutes", () => {
    expect(CAPCUT_SCAN_LIMIT).toBe(10);
    agentPoll(READY, T0);
    requestCapcutScan(T0);
    agentPoll(READY, T0 + 1);
    agentPoll({ ...READY, busy: true }, T0 + 2);
    expect(getCapcutScanState(T0 + 9 * 60_000).job?.status).toBe("running");
    expect(getCapcutScanState(T0 + 10 * 60_000 + 1).job).toMatchObject({
      status: "failed",
      message: expect.stringMatching(/10 phút/),
    });
  });

  it("fails at once when the station is idle again but never reported the result", () => {
    agentPoll(READY, T0);
    const job = requestCapcutScan(T0);
    agentPoll(READY, T0 + 1);
    // Right after pickup the station may still report idle once: not a lost result yet.
    agentPoll(READY, T0 + 5_000);
    expect(getCapcutScanState(T0 + 5_001).job?.status).toBe("running");
    agentPoll({ ...READY, busy: true }, T0 + 10_000);
    agentPoll(READY, T0 + 200_000);
    expect(getCapcutScanState(T0 + 200_001).job).toMatchObject({
      status: "failed",
      message: expect.stringMatching(/mất mạng/),
    });
    expect(agentFinish(job.id, { ok: true, message: "Muộn", created: 1 }, T0 + 200_002)).toBe(false);
  });
});
