import { describe, expect, it } from "vitest";
import { can } from "./permissions";

describe("permissions (docs/01-scope.md §3)", () => {
  it("members can use the app but not manage it", () => {
    const member = { role: "member" };
    expect(can(member, "download:use")).toBe(true);
    expect(can(member, "task:use")).toBe(true);
    expect(can(member, "task:manage")).toBe(false);
    expect(can(member, "template:submit")).toBe(true);
    expect(can(member, "template:manage")).toBe(false);
    expect(can(member, "member:manage")).toBe(false);
    expect(can(member, "guide:read")).toBe(true);
    expect(can(member, "material:read")).toBe(true);
    expect(can(member, "article:read")).toBe(true);
    expect(can(member, "report:create")).toBe(true);
    expect(can(member, "guide:write")).toBe(false);
    expect(can(member, "report:manage")).toBe(false);
  });

  it("admins manage content and members but not other admins", () => {
    const admin = { role: "admin" };
    expect(can(admin, "member:manage")).toBe(true);
    expect(can(admin, "task:manage")).toBe(true);
    expect(can(admin, "task:review")).toBe(true);
    expect(can(admin, "template:manage")).toBe(true);
    expect(can(admin, "guide:write")).toBe(true);
    expect(can(admin, "material:write")).toBe(true);
    expect(can(admin, "article:write")).toBe(true);
    expect(can(admin, "report:manage")).toBe(true);
    expect(can(admin, "admin:manage")).toBe(false);
    expect(can(admin, "system:settings")).toBe(true);
  });

  it("owner can do everything; unknown roles nothing", () => {
    expect(can({ role: "owner" }, "system:settings")).toBe(true);
    expect(can({ role: "hacker" }, "guide:read")).toBe(false);
    expect(can(null, "guide:read")).toBe(false);
  });
});
