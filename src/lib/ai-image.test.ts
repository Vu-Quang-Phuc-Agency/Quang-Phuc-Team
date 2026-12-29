import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { FLUX_DIMENSIONS, generateAiImage } from "@/lib/ai-image";

// Minimal valid JPEG magic bytes (FF D8 FF ...)
const FAKE_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
// Minimal valid PNG magic bytes (89 50 4E 47 ...)
const FAKE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("generateAiImage", () => {
  it("calls Cloudflare Workers AI FLUX with 9:16 dimensions and decodes JSON base64 JPEG", async () => {
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      expect(String(input)).toContain("/accounts/acc123456/ai/run/@cf/black-forest-labs/flux-1-schnell");
      const body = JSON.parse(String(init?.body)) as { width: number; height: number; steps: number; prompt: string };
      expect(body).toEqual({
        prompt: "sunset beach 9:16",
        steps: 4,
        ...FLUX_DIMENSIONS["9:16"],
      });
      return Response.json({
        success: true,
        result: { image: Buffer.from(FAKE_JPEG).toString("base64") },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await generateAiImage({
      prompt: "sunset beach 9:16",
      aspectRatio: "9:16",
      provider: "cloudflare",
      config: { cfAccountId: "acc123456", cfApiToken: "tok_secret", geminiApiKey: "" },
    });

    expect(res.provider).toBe("cloudflare");
    expect(res.mime).toBe("image/jpeg");
    expect(res.ext).toBe("jpg");
    expect(res.bytes.byteLength).toBe(FAKE_JPEG.byteLength);
  });

  it("maps Cloudflare 429 to RATE_LIMITED", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("quota exceeded", { status: 429 })),
    );
    await expect(
      generateAiImage({
        prompt: "test",
        aspectRatio: "1:1",
        provider: "cloudflare",
        config: { cfAccountId: "acc123456", cfApiToken: "tok_secret", geminiApiKey: "" },
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("calls Gemini Image Interactions API with aspect_ratio and optional reference image", async () => {
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
      const body = JSON.parse(String(init?.body)) as {
        model: string;
        input: Array<{ type: string; text?: string; data?: string; mime_type?: string }>;
        response_format: { type: string; aspect_ratio: string; image_size: string };
      };
      expect(body.model).toBe("gemini-nano-banana-2.1");
      expect(body.response_format).toEqual({ type: "image", aspect_ratio: "9:16", image_size: "1K" });
      expect(body.input).toHaveLength(2);
      expect(body.input[1]).toEqual({ type: "image", data: "YWJj", mime_type: "image/jpeg" });
      return Response.json({
        outputs: [{ type: "image", data: Buffer.from(FAKE_PNG).toString("base64") }],
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await generateAiImage({
      prompt: "poster chữ Việt đẹp",
      aspectRatio: "9:16",
      provider: "gemini",
      config: { cfAccountId: "", cfApiToken: "", geminiApiKey: "AIza_test" },
      referenceImage: { base64: "YWJj", mimeType: "image/jpeg" },
    });

    expect(res.provider).toBe("gemini");
    expect(res.mime).toBe("image/png");
    expect(res.ext).toBe("png");
  });

  it("rejects when Cloudflare credentials are missing", async () => {
    await expect(
      generateAiImage({
        prompt: "test",
        aspectRatio: "1:1",
        provider: "cloudflare",
        config: { cfAccountId: "", cfApiToken: "", geminiApiKey: "" },
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
