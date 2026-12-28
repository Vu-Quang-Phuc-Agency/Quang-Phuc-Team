import { unzipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
  db: { insert: () => ({ values: async () => undefined }) },
}));
vi.mock("@/lib/tiktok-provider", () => ({ resolveCached: vi.fn(), resolveTikTokFallback: vi.fn() }));
vi.mock("@/lib/instagram-provider", () => ({ resolveInstagramCached: vi.fn() }));
vi.mock("@/lib/settings", () => ({ getInstagramSessionId: vi.fn(async () => "") }));

import { resolveInstagramCached } from "@/lib/instagram-provider";
import { getInstagramSessionId } from "@/lib/settings";
import { resolveCached, resolveTikTokFallback } from "@/lib/tiktok-provider";
import { buildImagesZip, previewMedia, streamMedia, streamPreviewImage } from "./service";
import { AppError } from "@/lib/errors";

const LINK = "https://www.tiktok.com/@creator/photo/123";
const IMG = (n: number) => `https://p16-sign.tiktokcdn.com/image-${n}.jpeg`;
const IG_LINK = "https://www.instagram.com/p/CG0UU3yl7oa/";
const IG_REEL = "https://www.instagram.com/reel/DhBsIuBtq0U/";
const IG_IMG = (n: number) => `https://scontent.cdninstagram.com/v/t51/photo-${n}.jpg`;
const IG_VID = (n: number) => `https://instagram.fhan5-8.fna.fbcdn.net/o1/v/t2/clip-${n}.mp4`;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(resolveCached).mockReset();
  vi.mocked(resolveTikTokFallback).mockReset();
  vi.mocked(resolveInstagramCached).mockReset();
  vi.mocked(getInstagramSessionId).mockResolvedValue("");
});

describe("buildImagesZip (slideshow → ZIP)", () => {
  it("downloads every image and packs them into one archive", async () => {
    vi.mocked(resolveCached).mockResolvedValue({
      title: "Ảnh đẹp",
      author: "creator",
      cover: null,
      durationSec: null,
      video: null,
      audio: null,
      images: [IMG(1), IMG(2), IMG(3)],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => new Response(new TextEncoder().encode(`data:${url}`), { status: 200 })),
    );

    const result = await buildImagesZip({ userId: "u1", input: LINK });

    expect(result.fileName).toBe("creator - Ảnh đẹp.zip");
    const files = unzipSync(result.body);
    expect(Object.keys(files).sort()).toEqual([
      "creator - Ảnh đẹp-1.jpg",
      "creator - Ảnh đẹp-2.jpg",
      "creator - Ảnh đẹp-3.jpg",
    ]);
    expect(new TextDecoder().decode(files["creator - Ảnh đẹp-2.jpg"])).toBe(`data:${IMG(2)}`);
  });

  it("rejects a video post with no images", async () => {
    vi.mocked(resolveCached).mockResolvedValue({
      title: "Video",
      author: "creator",
      cover: null,
      durationSec: 10,
      video: "https://v16m.tiktokcdn-us.com/v.mp4",
      audio: null,
      images: [],
    });
    await expect(buildImagesZip({ userId: "u1", input: LINK })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("fails cleanly when one image cannot be fetched, instead of returning a partial archive", async () => {
    vi.mocked(resolveCached).mockResolvedValue({
      title: "Ảnh",
      author: "creator",
      cover: null,
      durationSec: null,
      video: null,
      audio: null,
      images: [IMG(1), IMG(2)],
    });
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        call += 1;
        return new Response("nope", { status: call === 1 ? 200 : 500 });
      }),
    );
    const error = await buildImagesZip({ userId: "u1", input: LINK }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe("UPSTREAM_ERROR");
  });

  it("refuses media hosts outside the allow-list", async () => {
    vi.mocked(resolveCached).mockResolvedValue({
      title: "Ảnh",
      author: "creator",
      cover: null,
      durationSec: null,
      video: null,
      audio: null,
      images: ["https://169.254.169.254/latest"],
    });
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(buildImagesZip({ userId: "u1", input: LINK })).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refuses a CDN redirect to a non-allowlisted host without fetching it (SSRF)", async () => {
    vi.mocked(resolveCached).mockResolvedValue({
      title: "Ảnh",
      author: "creator",
      cover: null,
      durationSec: null,
      video: null,
      audio: null,
      images: [IMG(1)],
    });
    const fetchSpy = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://169.254.169.254/latest/meta-data" },
        }),
    );
    vi.stubGlobal("fetch", fetchSpy);
    await expect(buildImagesZip({ userId: "u1", input: LINK })).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("follows a redirect when the new host is still allowlisted", async () => {
    vi.mocked(resolveCached).mockResolvedValue({
      title: "Ảnh",
      author: "creator",
      cover: null,
      durationSec: null,
      video: null,
      audio: null,
      images: [IMG(1)],
    });
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        call += 1;
        if (call === 1) {
          return new Response(null, {
            status: 302,
            headers: { location: "https://p16-sign.tiktokcdn.com/real-image.jpg" },
          });
        }
        return new Response(new TextEncoder().encode("real-image"), { status: 200 });
      }),
    );
    const result = await buildImagesZip({ userId: "u1", input: LINK });
    const files = unzipSync(result.body);
    expect(new TextDecoder().decode(files["creator - Ảnh-1.jpg"])).toBe("real-image");
  });

  it("rejects slideshows with too many images before downloading anything", async () => {
    vi.mocked(resolveCached).mockResolvedValue({
      title: "Ảnh",
      author: "creator",
      cover: null,
      durationSec: null,
      video: null,
      audio: null,
      images: Array.from({ length: 36 }, (_, i) => IMG(i)),
    });
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(buildImagesZip({ userId: "u1", input: LINK })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("forwards direct TikTok session cookies and falls back to TikWM if direct CDN rejects with 403", async () => {
    vi.mocked(resolveCached).mockResolvedValue({
      title: "Clip direct",
      author: "creator",
      cover: null,
      durationSec: 12,
      video: "https://v16-webapp-prime.tiktok.com/direct.mp4",
      audio: null,
      images: [],
      mediaCookie: "tt_chain_token=expired",
      mediaReferer: "https://www.tiktok.com/",
    });
    vi.mocked(resolveTikTokFallback).mockResolvedValue({
      title: "Clip direct",
      author: "creator",
      cover: null,
      durationSec: 12,
      video: "https://www.tikwm.com/video/media/play/fallback.mp4",
      audio: null,
      images: [],
      mediaReferer: "https://www.tikwm.com/",
    });

    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://v16-webapp-prime.tiktok.com/direct.mp4") {
        expect((init?.headers as Record<string, string>)?.Cookie).toBe("tt_chain_token=expired");
        expect((init?.headers as Record<string, string>)?.Referer).toBe("https://www.tiktok.com/");
        return new Response("forbidden", { status: 403 });
      }
      if (url === "https://www.tikwm.com/video/media/play/fallback.mp4") {
        expect((init?.headers as Record<string, string>)?.Referer).toBe("https://www.tikwm.com/");
        return new Response(new TextEncoder().encode("mp4"), {
          status: 200,
          headers: { "content-type": "video/mp4" },
        });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = await streamMedia({ userId: "u1", input: LINK, kind: "video", index: 0 });
    expect(resolveTikTokFallback).toHaveBeenCalledWith(LINK);
    expect(file.fileName).toBe("creator - Clip direct.mp4");
    expect(file.contentType).toBe("video/mp4");
  });
});

describe("Instagram downloader", () => {
  it("returns proxy preview URLs for Instagram photo posts without leaking CDN links", async () => {
    vi.mocked(getInstagramSessionId).mockResolvedValue("sess_1234567890");
    vi.mocked(resolveInstagramCached).mockResolvedValue({
      canonicalUrl: IG_LINK,
      title: "Ảnh mùa hè",
      author: "qpteam",
      cover: IG_IMG(1),
      durationSec: null,
      images: [IG_IMG(1), IG_IMG(2)],
      videos: [],
    });

    const preview = await previewMedia("https://www.instagram.com/p/CG0UU3yl7oa/?igsh=abc");

    expect(resolveInstagramCached).toHaveBeenCalledWith(IG_LINK, { sessionId: "sess_1234567890" });
    expect(preview).toEqual({
      platform: "instagram",
      url: IG_LINK,
      title: "Ảnh mùa hè",
      author: "qpteam",
      cover: `/api/downloads/preview?url=${encodeURIComponent(IG_LINK)}&index=0`,
      durationSec: null,
      hasVideo: false,
      hasAudio: false,
      videos: [],
      videoThumbs: [],
      images: [0, 1],
      imageThumbs: [
        `/api/downloads/preview?url=${encodeURIComponent(IG_LINK)}&index=0`,
        `/api/downloads/preview?url=${encodeURIComponent(IG_LINK)}&index=1`,
      ],
    });
  });

  it("returns video preview with cover proxy and duration for an Instagram Reel", async () => {
    vi.mocked(resolveInstagramCached).mockResolvedValue({
      canonicalUrl: IG_REEL,
      title: "Reel luyện tập",
      author: "leomessi",
      cover: IG_IMG(9),
      durationSec: 18,
      images: [],
      videos: [{ url: IG_VID(1), cover: IG_IMG(9), durationSec: 18 }],
    });

    const preview = await previewMedia(IG_REEL);

    expect(preview).toEqual({
      platform: "instagram",
      url: IG_REEL,
      title: "Reel luyện tập",
      author: "leomessi",
      cover: `/api/downloads/preview?url=${encodeURIComponent(IG_REEL)}&kind=cover&index=0`,
      durationSec: 18,
      hasVideo: true,
      hasAudio: false,
      videos: [0],
      videoThumbs: [`/api/downloads/preview?url=${encodeURIComponent(IG_REEL)}&kind=video&index=0`],
      images: [],
      imageThumbs: [],
    });
  });

  it("streams an Instagram Reel MP4 without numeric suffix and indexes multi-video carousels", async () => {
    vi.mocked(resolveInstagramCached).mockResolvedValueOnce({
      canonicalUrl: IG_REEL,
      title: "Reel hay",
      author: "leomessi",
      cover: IG_IMG(1),
      durationSec: 18,
      images: [],
      videos: [{ url: IG_VID(1), cover: IG_IMG(1), durationSec: 18 }],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(new TextEncoder().encode("mp4bytes"), {
            status: 200,
            headers: { "content-type": "video/mp4" },
          }),
      ),
    );

    const single = await streamMedia({ userId: "u1", input: IG_REEL, kind: "video", index: 0 });
    expect(single.fileName).toBe("leomessi - Reel hay.mp4");
    expect(single.contentType).toBe("video/mp4");

    vi.mocked(resolveInstagramCached).mockResolvedValueOnce({
      canonicalUrl: IG_LINK,
      title: "Hai video",
      author: "studio",
      cover: IG_IMG(1),
      durationSec: null,
      images: [],
      videos: [
        { url: IG_VID(1), cover: IG_IMG(1), durationSec: 10 },
        { url: IG_VID(2), cover: IG_IMG(2), durationSec: 12 },
      ],
    });
    const second = await streamMedia({ userId: "u1", input: IG_LINK, kind: "video", index: 1 });
    expect(second.fileName).toBe("studio - Hai video-2.mp4");
  });

  it("proxies Reel cover thumbnails via kind='cover' and kind='video'", async () => {
    vi.mocked(resolveInstagramCached).mockResolvedValue({
      canonicalUrl: IG_REEL,
      title: "Reel",
      author: "leomessi",
      cover: IG_IMG(1),
      durationSec: 18,
      images: [],
      videos: [{ url: IG_VID(1), cover: IG_IMG(2), durationSec: 18 }],
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(new TextEncoder().encode("jpg"), { status: 200, headers: { "content-type": "image/jpeg" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const cover = await streamPreviewImage({ input: IG_REEL, kind: "cover", index: 0 });
    expect(cover.contentType).toBe("image/jpeg");
    expect(fetchMock).toHaveBeenLastCalledWith(IG_IMG(1), expect.any(Object));

    const thumb = await streamPreviewImage({ input: IG_REEL, kind: "video", index: 0 });
    expect(thumb.contentType).toBe("image/jpeg");
    expect(fetchMock).toHaveBeenLastCalledWith(IG_IMG(2), expect.any(Object));
  });

  it("packs Instagram carousel images into a ZIP with content-type extensions", async () => {
    vi.mocked(resolveInstagramCached).mockResolvedValue({
      canonicalUrl: IG_LINK,
      title: "Bộ ảnh IG",
      author: "studio",
      cover: IG_IMG(1),
      durationSec: null,
      images: [IG_IMG(1), IG_IMG(2)],
      videos: [],
    });
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        call += 1;
        return new Response(new TextEncoder().encode(`ig:${call}`), {
          status: 200,
          headers: { "content-type": call === 2 ? "image/webp" : "image/jpeg" },
        });
      }),
    );

    const zip = await buildImagesZip({ userId: "u1", input: IG_LINK });
    expect(zip.fileName).toBe("studio - Bộ ảnh IG.zip");
    const files = unzipSync(zip.body);
    expect(Object.keys(files).sort()).toEqual(["studio - Bộ ảnh IG-1.jpg", "studio - Bộ ảnh IG-2.webp"]);
  });

  it("streams a single Instagram image and uses 'instagram' fallback name when title and author are empty", async () => {
    vi.mocked(resolveInstagramCached).mockResolvedValue({
      canonicalUrl: IG_LINK,
      title: "",
      author: "",
      cover: IG_IMG(1),
      durationSec: null,
      images: [IG_IMG(1)],
      videos: [],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(new TextEncoder().encode("img"), { status: 200, headers: { "content-type": "image/jpeg" } }),
      ),
    );

    const file = await streamMedia({ userId: "u1", input: IG_LINK, kind: "image", index: 0 });
    expect(file.fileName).toBe("instagram-1.jpg");
    expect(file.contentType).toBe("image/jpeg");
  });

  it("proxies preview images and rejects non-Instagram CDN redirects (SSRF)", async () => {
    vi.mocked(resolveInstagramCached).mockResolvedValue({
      canonicalUrl: IG_LINK,
      title: "Ảnh",
      author: "studio",
      cover: IG_IMG(1),
      durationSec: null,
      images: [IG_IMG(1)],
      videos: [],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest/meta-data" } }),
      ),
    );

    await expect(streamPreviewImage({ input: IG_LINK, index: 0 })).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
  });

  it("rejects Instagram profile links with a specific Vietnamese validation error", async () => {
    await expect(previewMedia("https://www.instagram.com/quangphuc/")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      message: expect.stringContaining("Link Instagram chưa đúng"),
    });
  });
});
