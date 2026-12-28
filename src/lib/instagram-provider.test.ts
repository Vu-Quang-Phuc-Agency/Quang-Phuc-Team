import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  clearInstagramCache,
  extractFromEmbedHtml,
  extractFromGraphqlMedia,
  extractFromPageHtml,
  extractFromRestPayload,
  resolveInstagramCached,
} from "@/lib/instagram-provider";

const CDN = (name: string) => `https://scontent.cdninstagram.com/v/t51/${name}.jpg`;
const VIDEO_CDN = (name: string) => `https://instagram.fhan5-8.fna.fbcdn.net/o1/v/t2/${name}.mp4`;

afterEach(() => {
  clearInstagramCache();
  vi.unstubAllGlobals();
});

describe("extractFromRestPayload", () => {
  it("extracts both photo slides and video slides from a mixed carousel at highest resolution", () => {
    const result = extractFromRestPayload({
      items: [
        {
          user: { username: "qpteam" },
          caption: { text: "Bộ ảnh và video" },
          carousel_media: [
            {
              media_type: 1,
              image_versions2: {
                candidates: [
                  { url: CDN("small-1"), width: 320, height: 400 },
                  { url: CDN("large-1"), width: 1080, height: 1350 },
                ],
              },
            },
            {
              media_type: 2,
              video_duration: 12.5,
              image_versions2: { candidates: [{ url: CDN("video-thumb"), width: 1080, height: 1920 }] },
              video_versions: [
                { url: VIDEO_CDN("low"), width: 480, height: 854 },
                { url: VIDEO_CDN("hd"), width: 1080, height: 1920 },
              ],
            },
            {
              media_type: 1,
              image_versions2: { candidates: [{ url: CDN("large-2"), width: 1080, height: 1350 }] },
            },
          ],
        },
      ],
    });
    expect(result).toEqual({
      author: "qpteam",
      title: "Bộ ảnh và video",
      cover: CDN("large-1"),
      durationSec: 12.5,
      images: [CDN("large-1"), CDN("large-2")],
      videos: [{ url: VIDEO_CDN("hd"), cover: CDN("video-thumb"), durationSec: 12.5 }],
    });
  });

  it("extracts a single Reel from Polaris SSR video_versions when dimensions are omitted", () => {
    const result = extractFromRestPayload({
      xig_polaris_media: {
        if_not_gated_logged_out: {
          __typename: "XIGPolarisVideoMedia",
          media_type: 2,
          user: { username: "leomessi" },
          caption: { text: "Reel hay" },
          display_uri: CDN("reel-cover"),
          video_versions: [
            { type: 101, url: VIDEO_CDN("reel-hd") },
            { type: 103, url: VIDEO_CDN("reel-sd") },
          ],
        },
      },
    });
    expect(result).toEqual({
      author: "leomessi",
      title: "Reel hay",
      cover: CDN("reel-cover"),
      durationSec: null,
      images: [],
      videos: [{ url: VIDEO_CDN("reel-hd"), cover: CDN("reel-cover"), durationSec: null }],
    });
  });

  it("drops unsafe URLs outside Instagram CDNs", () => {
    const result = extractFromRestPayload({
      items: [
        {
          user: { username: "qpteam" },
          image_versions2: { candidates: [{ url: "https://169.254.169.254/x.jpg", width: 1080, height: 1080 }] },
          video_versions: [{ url: "https://evil.example.com/v.mp4", width: 1080, height: 1920 }],
        },
      ],
    });
    expect(result).toBeNull();
  });
});

describe("extractFromGraphqlMedia", () => {
  it("extracts full carousel images at highest display_resources resolution", () => {
    const result = extractFromGraphqlMedia({
      owner: { username: "creator_vn" },
      edge_media_to_caption: { edges: [{ node: { text: "Ảnh mùa thu" } }] },
      edge_sidecar_to_children: {
        edges: [
          {
            node: {
              is_video: false,
              display_url: CDN("fallback-1"),
              display_resources: [
                { src: CDN("640-1"), config_width: 640, config_height: 640 },
                { src: CDN("1080-1"), config_width: 1080, config_height: 1080 },
              ],
            },
          },
          {
            node: {
              is_video: false,
              display_url: CDN("1080-2"),
            },
          },
        ],
      },
    });
    expect(result).toEqual({
      author: "creator_vn",
      title: "Ảnh mùa thu",
      cover: CDN("1080-1"),
      durationSec: null,
      images: [CDN("1080-1"), CDN("1080-2")],
      videos: [],
    });
  });

  it("extracts a GraphVideo Reel with video_url, cover, and duration", () => {
    const result = extractFromGraphqlMedia({
      is_video: true,
      video_url: VIDEO_CDN("clip-1"),
      video_duration: 18.018,
      display_url: CDN("clip-cover"),
      owner: { username: "leomessi" },
      edge_media_to_caption: { edges: [{ node: { text: "Training" } }] },
    });
    expect(result).toEqual({
      author: "leomessi",
      title: "Training",
      cover: CDN("clip-cover"),
      durationSec: 18.018,
      images: [],
      videos: [{ url: VIDEO_CDN("clip-1"), cover: CDN("clip-cover"), durationSec: 18.018 }],
    });
  });
});

describe("extractFromEmbedHtml", () => {
  it("extracts a full carousel from double-encoded gql_data inside PolarisEmbedSimple scripts", () => {
    const inner = JSON.stringify({
      gql_data: {
        shortcode_media: {
          owner: { username: "studio_vn" },
          edge_media_to_caption: { edges: [{ node: { text: "Bộ 2 ảnh" } }] },
          edge_sidecar_to_children: {
            edges: [
              { node: { is_video: false, display_url: CDN("embed-1") } },
              { node: { is_video: false, display_url: CDN("embed-2") } },
            ],
          },
        },
      },
    });
    const html = `<script>new ServerJS().handle({"require":[["PolarisEmbedSimple","init",[],${JSON.stringify([inner])}]]});</script>`;
    expect(extractFromEmbedHtml(html)).toEqual({
      author: "studio_vn",
      title: "Bộ 2 ảnh",
      cover: CDN("embed-1"),
      durationSec: null,
      images: [CDN("embed-1"), CDN("embed-2")],
      videos: [],
    });
  });

  it("extracts Reel video_url and duration from Instagram's contextJSON payload", () => {
    const inner = JSON.stringify({
      context: { type: "GraphVideo", shortcode: "DhBsIuBtq0U" },
      gql_data: {
        shortcode_media: {
          is_video: true,
          video_url: VIDEO_CDN("reel-ctx"),
          video_duration: 18,
          display_url: CDN("reel-ctx-cover"),
          owner: { username: "leomessi" },
          edge_media_to_caption: { edges: [{ node: { text: "Reel 18s" } }] },
        },
      },
    });
    const html = `<script>{"contextJSON":${JSON.stringify(inner)}}</script>`;
    expect(extractFromEmbedHtml(html)).toEqual({
      author: "leomessi",
      title: "Reel 18s",
      cover: CDN("reel-ctx-cover"),
      durationSec: 18,
      images: [],
      videos: [{ url: VIDEO_CDN("reel-ctx"), cover: CDN("reel-ctx-cover"), durationSec: 18 }],
    });
  });

  it("falls back to EmbeddedMediaImage HTML when scripts are absent", () => {
    const html = `
      <span class="UsernameText">minhanh</span>
      <img class="EmbeddedMediaImage" src="${CDN("single")}?a=1&amp;b=2" />
      <div class="Caption"><a class="CaptionUsername">minhanh</a>Chụp chiều nay<div class="CaptionComments">Xem bình luận</div></div>
    `;
    expect(extractFromEmbedHtml(html)).toEqual({
      author: "minhanh",
      title: "Chụp chiều nay",
      cover: `${CDN("single")}?a=1&b=2`,
      durationSec: null,
      images: [`${CDN("single")}?a=1&b=2`],
      videos: [],
    });
  });
});

describe("extractFromPageHtml", () => {
  it("extracts mixed carousel photos and videos from Polaris SSR xig_polaris_media JSON", () => {
    const html = `<script type="application/json">{"data":{"xig_polaris_media":{"if_not_gated_logged_out":{"user":{"username":"leomessi"},"caption":{"text":"Polaris mixed"},"carousel_media":[{"__typename":"XIGPolarisImageMedia","display_uri":"${CDN("p-1")}"},{"__typename":"XIGPolarisVideoMedia","display_uri":"${CDN("p-vid-cover")}","video_versions":[{"type":101,"url":"${VIDEO_CDN("p-vid")}"}]},{"__typename":"XIGPolarisImageMedia","display_uri":"${CDN("p-2")}"}]}}}}</script>`;
    expect(extractFromPageHtml(html)).toEqual({
      author: "leomessi",
      title: "Polaris mixed",
      cover: CDN("p-1"),
      durationSec: null,
      images: [CDN("p-1"), CDN("p-2")],
      videos: [{ url: VIDEO_CDN("p-vid"), cover: CDN("p-vid-cover"), durationSec: null }],
    });
  });

  it("extracts single photo and metadata from OpenGraph tags", () => {
    const html = `
      <meta property="og:image" content="${CDN("og-photo")}?x=1&amp;y=2" />
      <meta property="og:title" content="Minh Anh (@minhanh) on Instagram: &quot;Đi Đà Lạt&quot;" />
    `;
    expect(extractFromPageHtml(html)).toEqual({
      author: "minhanh",
      title: "Đi Đà Lạt",
      cover: `${CDN("og-photo")}?x=1&y=2`,
      durationSec: null,
      images: [`${CDN("og-photo")}?x=1&y=2`],
      videos: [],
    });
  });
});

describe("resolveInstagramCached", () => {
  it("keeps searching for video when embed returns only a cover image on a /reel/ link", async () => {
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/embed/captioned/")) {
        // Embed fallback has only a static cover image, no video_url.
        return new Response(`<img class="EmbeddedMediaImage" src="${CDN("reel-cover-only")}" />`, { status: 200 });
      }
      if (
        url === "https://www.instagram.com/reel/DhBsIuBtq0U/" &&
        String((init?.headers as Record<string, string>)?.["User-Agent"] ?? "").includes("facebookexternalhit")
      ) {
        return new Response(
          `<script type="application/json">{"data":{"xig_polaris_media":{"if_not_gated_logged_out":{"user":{"username":"leomessi"},"caption":{"text":"Real video"},"display_uri":"${CDN("reel-cover")}","video_versions":[{"type":101,"url":"${VIDEO_CDN("real-mp4")}"}]}}}}</script>`,
          { status: 200 },
        );
      }
      return new Response("", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await resolveInstagramCached("https://www.instagram.com/reel/DhBsIuBtq0U/");
    expect(res.videos).toEqual([{ url: VIDEO_CDN("real-mp4"), cover: CDN("reel-cover"), durationSec: null }]);
    expect(res.images).toEqual([]);
  });

  it("resolves /share/ links via Instagram redirect (including login ?next= recovery) and caches canonical URL", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url === "https://www.instagram.com/share/p/BA12345678/") {
        return new Response(null, {
          status: 302,
          headers: { location: "https://www.instagram.com/accounts/login/?next=%2Fp%2FCG0UU3yl7oa%2F" },
        });
      }
      if (url === "https://www.instagram.com/graphql/query") {
        return Response.json({
          data: {
            xdt_shortcode_media: {
              owner: { username: "qpteam" },
              edge_media_to_caption: { edges: [{ node: { text: "Test share" } }] },
              display_url: CDN("share-photo"),
            },
          },
        });
      }
      return new Response("", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await resolveInstagramCached("https://www.instagram.com/share/p/BA12345678/");
    expect(first).toEqual({
      canonicalUrl: "https://www.instagram.com/p/CG0UU3yl7oa/",
      author: "qpteam",
      title: "Test share",
      cover: CDN("share-photo"),
      durationSec: null,
      images: [CDN("share-photo")],
      videos: [],
    });

    // Second lookup under the canonical URL hits the cache without extra upstream calls.
    const callCount = fetchMock.mock.calls.length;
    const cached = await resolveInstagramCached("https://www.instagram.com/p/CG0UU3yl7oa/");
    expect(cached).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(callCount);
  });

  it("blocks /share/ redirects that leave Instagram hosts (SSRF)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest" } })),
    );
    await expect(resolveInstagramCached("https://www.instagram.com/share/p/BA12345678/")).rejects.toMatchObject({
      code: "UPSTREAM_ERROR",
    });
  });

  it("uses authenticated REST API first when sessionId is supplied", async () => {
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://i.instagram.com/api/v1/media/2428655494283901466/info/") {
        expect((init?.headers as Record<string, string>)?.Cookie).toBe("sessionid=my_session_token_123");
        return Response.json({
          items: [
            {
              user: { username: "auth_user" },
              caption: { text: "From REST" },
              image_versions2: { candidates: [{ url: CDN("rest-1"), width: 1080, height: 1080 }] },
            },
          ],
        });
      }
      return new Response("", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await resolveInstagramCached("https://www.instagram.com/p/CG0UU3yl7oa/", {
      sessionId: "my_session_token_123",
    });
    expect(res.images).toEqual([CDN("rest-1")]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
