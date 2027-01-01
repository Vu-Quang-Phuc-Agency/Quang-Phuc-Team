import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
const { clientIpFrom } = await import("@/lib/request-ip");

describe("clientIpFrom", () => {
  it("trusts Cloudflare over anything the visitor can write", () => {
    const headers = new Headers({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1, 203.0.113.7" });
    expect(clientIpFrom(headers)).toBe("203.0.113.7");
  });
  it("uses the address added last when there is no Cloudflare header", () => {
    expect(clientIpFrom(new Headers({ "x-forwarded-for": "1.1.1.1, 198.51.100.4" }))).toBe("198.51.100.4");
  });
  it("falls back to one shared address", () => {
    expect(clientIpFrom(new Headers())).toBe("unknown");
  });
});
