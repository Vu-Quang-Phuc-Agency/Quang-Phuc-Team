import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const root = vi.hoisted(() => ({ dir: "" }));
vi.mock("@/lib/storage", () => ({ storagePath: (key: string) => `${root.dir}/${key}` }));

const { savePart, takeParts } = await import("@/lib/upload-parts");
const bytes = (text: string) => new TextEncoder().encode(text);
const text = (data: Uint8Array) => new TextDecoder().decode(data);
const folder = (user: string, id: string) => path.join(root.dir, "tmp/upload", `${user}_${id}`);

describe("upload in parts", () => {
  beforeAll(async () => {
    root.dir = await mkdtemp(path.join(tmpdir(), "qp-parts-"));
  });
  afterAll(() => rm(root.dir, { recursive: true, force: true }));

  it("joins the parts in order, whatever order they came in, and forgets them", async () => {
    await savePart("u1", "a", 0, bytes("one "));
    await savePart("u1", "a", 2, bytes("three"));
    await savePart("u1", "a", 1, bytes("two "));
    expect(text(await takeParts("u1", "a", 3))).toBe("one two three");
    expect(existsSync(folder("u1", "a"))).toBe(false);
  });

  it("keeps the last copy of a part that was sent again", async () => {
    await savePart("u1", "b", 0, bytes("half"));
    await savePart("u1", "b", 0, bytes("whole"));
    expect(text(await takeParts("u1", "b", 1))).toBe("whole");
  });

  it("refuses an upload with a missing part and cleans it up", async () => {
    await savePart("u1", "c", 0, bytes("x"));
    await expect(takeParts("u1", "c", 2)).rejects.toThrow("Tệp gửi lên chưa đủ");
    expect(existsSync(folder("u1", "c"))).toBe(false);
  });

  it("never gives one person the parts of another", async () => {
    await savePart("u1", "d", 0, bytes("secret"));
    await expect(takeParts("u2", "d", 1)).rejects.toThrow();
    expect(text(await takeParts("u1", "d", 1))).toBe("secret");
  });
});
