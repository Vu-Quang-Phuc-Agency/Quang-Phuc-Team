import { beforeEach, describe, expect, it } from "vitest";
import { consumeRateLimit, resetRateLimits } from "./rate-limit";

describe("consumeRateLimit", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("allows requests up to the limit", () => {
    expect(consumeRateLimit("ip-a", 2, 1000, 0)).toEqual({ allowed: true });
    expect(consumeRateLimit("ip-a", 2, 1000, 10)).toEqual({ allowed: true });
  });

  it("blocks requests over the limit and reports retry time", () => {
    consumeRateLimit("ip-a", 1, 1000, 0);
    expect(consumeRateLimit("ip-a", 1, 1000, 400)).toEqual({ allowed: false, retryAfterMs: 600 });
  });

  it("starts a new window after expiry", () => {
    consumeRateLimit("ip-a", 1, 1000, 0);
    expect(consumeRateLimit("ip-a", 1, 1000, 1001)).toEqual({ allowed: true });
  });

  it("keeps buckets isolated per key", () => {
    consumeRateLimit("ip-a", 1, 1000, 0);
    expect(consumeRateLimit("ip-b", 1, 1000, 0)).toEqual({ allowed: true });
  });
});
