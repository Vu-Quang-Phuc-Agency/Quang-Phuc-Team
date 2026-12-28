import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { clearTikTokCache, FreeProvider, parseTikTokVideoHtml } from "@/lib/tiktok-provider";

const VIDEO_LINK = "https://www.tiktok.com/@creator/video/7000000000000000001";
const SHORT_LINK = "https://vt.tiktok.com/ZS123456/";

function makeUniversalHtml(itemStruct: Record<string, unknown>, statusCode = 0): string {
  const payload = {
    __DEFAULT_SCOPE__: {
      "webapp.video-detail": {
        statusCode,
        itemInfo: { itemStruct },
      },
    },
  };
  return `<!doctype html><html><body><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify(payload)}</script></body></html>`;
}

afterEach(() => {
  clearTikTokCache();
  vi.unstubAllGlobals();
});

describe("parseTikTokVideoHtml", () => {
  it("picks highest-bitrate H.264 watermark-free PlayAddr and preserves session cookies", () => {
    const html = makeUniversalHtml({
      desc: "Chuyển cảnh mượt #capcut",
      author: { nickname: "Minh Anh", uniqueId: "minhanh" },
      video: {
        duration: 14,
        cover: "https://p16-sign.tiktokcdn.com/cover.jpg",
        playAddr: "https://v16-webapp-prime.tiktok.com/fallback.mp4",
        downloadAddr: "https://v16-webapp-prime.tiktok.com/watermarked.mp4",
        bitrateInfo: [
          {
            Bitrate: 3_000_000,
            CodecType: "h265_hvc1",
            PlayAddr: { UrlList: ["https://v16-webapp-prime.tiktok.com/hevc-high.mp4"] },
          },
          {
            Bitrate: 1_200_000,
            CodecType: "h264",
            PlayAddr: { UrlList: ["https://v16-webapp-prime.tiktok.com/h264-low.mp4"] },
          },
          {
            Bitrate: 2_400_000,
            CodecType: "h264",
            PlayAddr: { UrlList: ["https://v16-webapp-prime.tiktok.com/h264-hd.mp4"] },
          },
        ],
      },
      music: { playUrl: "https://sf16-ies-music-va.tiktokcdn.com/sound.mp3" },
    });

    const parsed = parseTikTokVideoHtml(html, "ttwid=abc; tt_chain_token=xyz");
    expect(parsed).toEqual({
      title: "Chuyển cảnh mượt #capcut",
      author: "Minh Anh",
      cover: "https://p16-sign.tiktokcdn.com/cover.jpg",
      durationSec: 14,
      video: "https://v16-webapp-prime.tiktok.com/h264-hd.mp4",
      audio: "https://sf16-ies-music-va.tiktokcdn.com/sound.mp3",
      images: [],
      mediaCookie: "ttwid=abc; tt_chain_token=xyz",
      mediaReferer: "https://www.tiktok.com/",
    });
  });

  it("extracts slideshow images (preferring JPEG), keeps audio, and sets video to null", () => {
    const html = makeUniversalHtml({
      desc: "Bộ ảnh cực cháy",
      author: { uniqueId: "photo_creator" },
      video: {
        duration: 0,
        playAddr: "https://v16-webapp-prime.tiktok.com/dummy.mp4",
      },
      music: { playUrl: "https://sf16.muscdn.com/track.mp3" },
      imagePost: {
        cover: { imageURL: { urlList: ["https://p16-sign.tiktokcdn.com/cover.jpeg"] } },
        images: [
          {
            imageURL: {
              urlList: ["https://p16-sign.tiktokcdn.com/1.webp", "https://p16-sign.tiktokcdn.com/1.jpeg"],
            },
          },
          {
            imageURL: {
              urlList: ["https://p16-sign.tiktokcdn.com/2.jpeg"],
            },
          },
        ],
      },
    });

    const parsed = parseTikTokVideoHtml(html);
    expect(parsed).toEqual({
      title: "Bộ ảnh cực cháy",
      author: "photo_creator",
      cover: "https://p16-sign.tiktokcdn.com/cover.jpeg",
      durationSec: null,
      video: null,
      audio: "https://sf16.muscdn.com/track.mp3",
      images: ["https://p16-sign.tiktokcdn.com/1.jpeg", "https://p16-sign.tiktokcdn.com/2.jpeg"],
      mediaCookie: undefined,
      mediaReferer: "https://www.tiktok.com/",
    });
  });

  it("never falls back to downloadAddr or unsafe hosts", () => {
    const html = makeUniversalHtml({
      desc: "Unsafe",
      author: { uniqueId: "a" },
      video: {
        playAddr: "https://evil.example.com/v.mp4",
        downloadAddr: "https://v16-webapp-prime.tiktok.com/watermarked.mp4",
      },
    });
    expect(parseTikTokVideoHtml(html)).toBeNull();
  });
});

describe("FreeProvider (Direct TikTok → TikWM fallback)", () => {
  it("resolves directly from TikTok (following short-link redirects) without calling TikWM", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url === SHORT_LINK) {
        return new Response(null, { status: 302, headers: { location: VIDEO_LINK } });
      }
      if (url === VIDEO_LINK) {
        return new Response(
          makeUniversalHtml({
            desc: "Direct video",
            author: { nickname: "QP" },
            video: { duration: 10, playAddr: "https://v16-webapp-prime.tiktok.com/direct.mp4" },
          }),
          {
            status: 200,
            headers: { "set-cookie": "tt_chain_token=tok123; Path=/; HttpOnly" },
          },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const info = await new FreeProvider().resolve(SHORT_LINK);
    expect(info.video).toBe("https://v16-webapp-prime.tiktok.com/direct.mp4");
    expect(info.mediaCookie).toBe("tt_chain_token=tok123");
    expect(info.mediaReferer).toBe("https://www.tiktok.com/");
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("tikwm.com"))).toBe(false);
  });

  it("falls back to TikWM automatically when TikTok returns SlardarWAF", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url === VIDEO_LINK) {
        return new Response('<html><script id="slardar-config">{"slardarClient":"SlardarWAF"}</script></html>', {
          status: 200,
        });
      }
      if (url === "https://www.tikwm.com/api/") {
        return Response.json({
          code: 0,
          data: {
            title: "From TikWM",
            duration: 15,
            play: "https://www.tikwm.com/video/media/play/1.mp4",
            music: "https://www.tikwm.com/video/media/music/1.mp3",
            author: { nickname: "creator" },
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const info = await new FreeProvider().resolve(VIDEO_LINK);
    expect(info.title).toBe("From TikWM");
    expect(info.video).toBe("https://www.tikwm.com/video/media/play/1.mp4");
    expect(info.mediaReferer).toBe("https://www.tikwm.com/");
  });

  it("blocks short-link redirects leaving TikTok domains before falling back", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url === SHORT_LINK) {
        return new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest" } });
      }
      if (url === "https://www.tikwm.com/api/") {
        return Response.json({ code: -1, msg: "not found" });
      }
      throw new Error(`SSRF! Should never fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(new FreeProvider().resolve(SHORT_LINK)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("169.254.169.254"))).toBe(false);
  });
});
