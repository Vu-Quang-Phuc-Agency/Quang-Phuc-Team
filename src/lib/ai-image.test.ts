import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { checkCloudflareImage, FLUX_DIMENSIONS, generateAiImage } from "@/lib/ai-image";

// Minimal valid JPEG magic bytes (FF D8 FF ...)
const FAKE_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
// Minimal valid PNG magic bytes (89 50 4E 47 ...)
const FAKE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CF = { cfAccountId: "acc123456", cfApiToken: "tok_secret", geminiApiKey: "" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("generateAiImage", () => {
  it("asks FLUX.2 for a 9:16 picture as a form and decodes the base64 answer", async () => {
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      expect(String(input)).toContain("/accounts/acc123456/ai/run/@cf/black-forest-labs/flux-2-klein-4b");
      const form = init?.body as FormData;
      expect(form.get("prompt")).toBe("sunset beach 9:16");
      expect(Number(form.get("width"))).toBe(FLUX_DIMENSIONS["9:16"].width);
      expect(Number(form.get("height"))).toBe(FLUX_DIMENSIONS["9:16"].height);
      expect(new Headers(init?.headers).has("content-type")).toBe(false);
      return Response.json({ success: true, result: { image: Buffer.from(FAKE_JPEG).toString("base64") } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await generateAiImage({
      prompt: "sunset beach 9:16",
      aspectRatio: "9:16",
      provider: "cloudflare",
      config: CF,
    });
    expect(res).toMatchObject({ provider: "cloudflare", mime: "image/jpeg", ext: "jpg" });
    expect(res.bytes.byteLength).toBe(FAKE_JPEG.byteLength);
  });

  it("shrinks the reference picture below 512 px before sending it", async () => {
    const big = await sharp({ create: { width: 1200, height: 1600, channels: 3, background: "#38BDF8" } })
      .jpeg()
      .toBuffer();
    let size: { width?: number; height?: number } = {};
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL, init?: RequestInit) => {
        const file = (init?.body as FormData).get("input_image_0") as File;
        size = await sharp(Buffer.from(await file.arrayBuffer())).metadata();
        return Response.json({ result: { image: Buffer.from(FAKE_JPEG).toString("base64") } });
      }),
    );
    await generateAiImage({
      prompt: "same person, studio light",
      aspectRatio: "9:16",
      provider: "cloudflare",
      config: CF,
      referenceImage: { base64: big.toString("base64"), mimeType: "image/jpeg" },
    });
    expect(Math.max(size.width!, size.height!)).toBeLessThan(512);
  });

  it("falls back to FLUX.1 and crops its square picture to the asked shape", async () => {
    const square = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: "#0284C7" } })
      .jpeg()
      .toBuffer();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        if (String(url).includes("flux-2")) return new Response("down", { status: 500 });
        expect(JSON.parse(String(init?.body))).toEqual({ prompt: "test", steps: 4 });
        return Response.json({ result: { image: square.toString("base64") } });
      }),
    );
    const res = await generateAiImage({ prompt: "test", aspectRatio: "9:16", provider: "cloudflare", config: CF });
    expect(await sharp(res.bytes).metadata()).toMatchObject(FLUX_DIMENSIONS["9:16"]);
  });

  it("explains a wrong token and does not try the backup", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ success: false, errors: [{ code: 10000, message: "Authentication error" }] }, { status: 401 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      generateAiImage({ prompt: "test", aspectRatio: "1:1", provider: "cloudflare", config: CF }),
    ).rejects.toThrow(/API Token/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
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
        steps: [
          {
            type: "model_output",
            content: [{ type: "image", mime_type: "image/png", data: Buffer.from(FAKE_PNG).toString("base64") }],
          },
        ],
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

describe("checkCloudflareImage", () => {
  const config = { ...CF, imageProvider: "cloudflare" as const };
  const refused = () => Response.json({ success: false, errors: [{ code: 10000 }] }, { status: 401 });

  function answer(verify: () => Response) {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        calls.push(String(input));
        return String(input).endsWith("/tokens/verify") ? verify() : refused();
      }),
    );
    return calls;
  }

  it("says the token lacks Workers AI rights when Cloudflare still knows it", async () => {
    const calls = answer(() => Response.json({ success: true, result: { status: "active" } }));
    const result = await checkCloudflareImage(config);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("không có quyền Workers AI");
    expect(calls.at(-1)).toBe("https://api.cloudflare.com/client/v4/user/tokens/verify");
  });

  it("says the token is wrong when Cloudflare does not know it", async () => {
    answer(() => Response.json({ success: false, errors: [{ code: 1000 }] }, { status: 401 }));
    expect((await checkCloudflareImage(config)).message).toContain("Token sai");
  });

  it("checks an account token against its own account", async () => {
    const calls = answer(() => Response.json({ success: true, result: { status: "active" } }));
    await checkCloudflareImage({ ...config, cfApiToken: "cfat_example" });
    expect(calls.at(-1)).toBe("https://api.cloudflare.com/client/v4/accounts/acc123456/tokens/verify");
  });

  it("keeps the general message when the token check itself fails", async () => {
    answer(() => new Response("oops", { status: 502 }));
    expect((await checkCloudflareImage(config)).message).toContain("Cloudflare không nhận API Token");
  });
});
