import { describe, expect, it } from "vitest";
import { SseLimiter } from "./sse-limiter";

describe("SseLimiter", () => {
  it("caps streams per user", () => {
    const limiter = new SseLimiter(2, 10);
    const first = limiter.acquire("u1");
    const second = limiter.acquire("u1");
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(limiter.acquire("u1")).toBeNull();
    expect(limiter.countFor("u1")).toBe(2);

    first?.();
    expect(limiter.countFor("u1")).toBe(1);
    const third = limiter.acquire("u1");
    expect(third).not.toBeNull();
  });

  it("caps streams across all users", () => {
    const limiter = new SseLimiter(5, 2);
    const first = limiter.acquire("u1");
    const second = limiter.acquire("u2");
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(limiter.acquire("u3")).toBeNull();
    expect(limiter.size).toBe(2);
  });

  it("only releases once, even if cleanup runs twice", () => {
    const limiter = new SseLimiter(1, 1);
    const release = limiter.acquire("u1");
    release?.();
    release?.();
    expect(limiter.size).toBe(0);
    expect(limiter.acquire("u2")).not.toBeNull();
  });
});
