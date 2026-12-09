import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ getSession: vi.fn() }));

import type { SessionUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { getSession } from "@/lib/session";
import { action } from "./action";

const baseUser = {
  id: "u1",
  name: "Người thử",
  email: "u1@qpteam.local",
  emailVerified: true,
  image: null,
  username: "u1",
  displayUsername: "u1",
  role: "member",
  banned: false,
  banReason: null,
  banExpires: null,
  phone: null,
  contactEmail: null,
  facebookUrl: null,
  capcutId: null,
  status: "active",
  joinedAt: new Date(),
  mustChangePassword: false,
  mustCompleteProfile: false,
  adminNote: null,
  lastSeenAt: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
} as unknown as SessionUser;

function signIn(user: SessionUser | null) {
  vi.mocked(getSession).mockResolvedValue((user ? { user } : null) as never);
}

const schema = z.object({ name: z.string().min(2, "Tên quá ngắn.") });
const handler = vi.fn(async (input: { name: string }) => ({ saved: input.name }));

beforeEach(() => {
  vi.clearAllMocks();
  signIn(baseUser);
});

describe("action wrapper guards", () => {
  it("returns UNAUTHENTICATED without a session", async () => {
    signIn(null);
    const run = action({ schema, handler });
    await expect(run({ name: "ok" })).resolves.toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("blocks paused and banned accounts", async () => {
    signIn({ ...baseUser, status: "paused" } as SessionUser);
    await expect(action({ schema, handler })({ name: "ok" })).resolves.toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });

    signIn({ ...baseUser, banned: true } as SessionUser);
    await expect(action({ schema, handler })({ name: "ok" })).resolves.toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("blocks normal actions until onboarding is complete", async () => {
    signIn({ ...baseUser, mustChangePassword: true } as SessionUser);
    await expect(action({ schema, handler })({ name: "ok" })).resolves.toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("lets onboarding actions run before the profile is complete", async () => {
    signIn({ ...baseUser, mustCompleteProfile: true } as SessionUser);
    const run = action({ schema, allowBeforeOnboarding: true, handler });
    await expect(run({ name: "ok" })).resolves.toEqual({ ok: true, data: { saved: "ok" } });
    expect(handler).toHaveBeenCalledOnce();
  });

  it("checks the required permission", async () => {
    const run = action({ schema, permission: "member:manage", handler });
    await expect(run({ name: "ok" })).resolves.toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns field errors from Zod", async () => {
    const result = await action({ schema, handler })({ name: "x" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR", fields: { name: "Tên quá ngắn." } } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("maps AppError and hides unexpected errors", async () => {
    const failing = vi.fn(async () => {
      throw new AppError("CONFLICT", "Đã tồn tại.", { name: "Trùng" });
    });
    await expect(action({ schema, handler: failing })({ name: "ok" })).resolves.toEqual({
      ok: false,
      error: { code: "CONFLICT", message: "Đã tồn tại.", fields: { name: "Trùng" } },
    });

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const crash = vi.fn(async () => {
      throw new Error("secret internal detail");
    });
    await expect(action({ schema, handler: crash })({ name: "ok" })).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR" },
    });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
