import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "./proxy";

function request(path: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(new URL(path, "http://localhost:3001"), init);
}

describe("proxy auth gate", () => {
  it("redirects unauthenticated app requests to login", () => {
    const response = proxy(request("/overview"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3001/login");
  });

  it("lets unauthenticated Server Actions reach the action wrapper", () => {
    const response = proxy(request("/", { method: "POST", headers: { "next-action": "test" } }));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("allows public routes without a session", () => {
    for (const path of ["/", "/login"]) {
      const response = proxy(request(path));
      expect(response.status).toBe(200);
      expect(response.headers.get("x-middleware-next")).toBe("1");
    }
  });
});
