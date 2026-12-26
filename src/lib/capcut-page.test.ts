import { describe, expect, it } from "vitest";
import { parseTemplatePage } from "./capcut-page";

const ID = "7713281284424027393";

function page(overrides: Record<string, unknown> = {}) {
  const data = {
    loaderData: {
      layout: null,
      $: {
        recommendList: [{ templateId: "7267815263674862850", usageAmount: 24312, likeAmount: 28407 }],
        templateDetail: {
          templateId: ID,
          title: "NHẠC CHÁY",
          desc: "Nghĩ thôi cũng thấy nhức đầu.. | #vqpteam",
          coverUrl: "https://p16.example.com/a.jpg",
          usageAmount: 54,
          likeAmount: 5,
          createTime: 1795888442,
          author: { name: "Vầng [VQP]", avatarUrl: "https://p16.example.com/b.jpg", secUid: "T8atz=", uid: 0 },
          ...overrides,
        },
      },
    },
  };
  return `<html><script type="application/json" id="__MODERN_ROUTER_DATA__" nonce="x">${JSON.stringify(data)}</script></html>`;
}

describe("parseTemplatePage", () => {
  it("reads the template's own numbers, not the recommended ones", () => {
    expect(parseTemplatePage(page(), ID)).toMatchObject({
      title: "NHẠC CHÁY",
      usageCount: 54,
      likeCount: 5,
      author: { secUid: "T8atz=", name: "Vầng [VQP]" },
    });
  });

  it("keeps a real zero", () => {
    expect(parseTemplatePage(page({ usageAmount: 0 }), ID)?.usageCount).toBe(0);
  });

  it("fails instead of guessing when data is missing, wrong or for another template", () => {
    expect(parseTemplatePage(page({ usageAmount: undefined }), ID)).toBeNull();
    expect(parseTemplatePage(page({ usageAmount: "54" }), ID)).toBeNull();
    expect(parseTemplatePage(page({ author: { name: "x", secUid: "" } }), ID)).toBeNull();
    expect(parseTemplatePage(page(), "7000000000000000000")).toBeNull();
    expect(parseTemplatePage("<html></html>", ID)).toBeNull();
  });

  it("ignores image links that are not https", () => {
    expect(parseTemplatePage(page({ coverUrl: "javascript:alert(1)" }), ID)?.coverUrl).toBeNull();
  });

  it("reads the preview video only when it is https", () => {
    expect(parseTemplatePage(page(), ID)?.videoUrl).toBeNull();
    expect(parseTemplatePage(page({ videoUrl: "https://v16-vod.capcutvod.com/a/b/video/" }), ID)?.videoUrl).toBe(
      "https://v16-vod.capcutvod.com/a/b/video/",
    );
    expect(parseTemplatePage(page({ videoUrl: "http://v16-vod.capcutvod.com/a" }), ID)?.videoUrl).toBeNull();
  });
});
