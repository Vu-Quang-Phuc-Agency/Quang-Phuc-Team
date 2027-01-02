import path from "node:path";
import { expect, test, type Page, type Route } from "@playwright/test";
import { E2E_TREND_COUNT, E2E_TREND_PREFIX } from "./credentials";

const CLIP = path.join(__dirname, "fixtures", "clip.webm");
const VIDEO_URL = "**/api/trends/*/video?f=1*";

const sendClip = (route: Route) => route.fulfill({ path: CLIP, contentType: "video/webm" });
const playButton = (page: Page, n: number) =>
  page.getByRole("button", { name: `Phát video ${E2E_TREND_PREFIX} ${n}`, exact: true });
const stopButton = (page: Page, n: number) =>
  page.getByRole("button", { name: `Dừng video ${E2E_TREND_PREFIX} ${n}`, exact: true });

test.describe("Video trend trên điện thoại", () => {
  test.use({ storageState: "e2e/.auth/e2emember.json", viewport: { width: 375, height: 812 }, hasTouch: true });

  test("Rớt mạng một lần thì tự phát lại, không báo lỗi", async ({ page }) => {
    let calls = 0;
    await page.route(VIDEO_URL, (route) => (++calls === 1 ? route.abort() : sendClip(route)));
    await page.goto("/trends");
    await playButton(page, 1).tap();
    await expect(stopButton(page, 1)).toBeVisible();
    await expect(page.getByText("Không phát được video này")).toHaveCount(0);
  });

  test("Lỗi hẳn thì báo, bấm lại là phát được mà không cần tải lại trang", async ({ page }) => {
    let broken = true;
    await page.route(VIDEO_URL, (route) => (broken ? route.abort() : sendClip(route)));
    await page.goto("/trends");
    await playButton(page, 1).tap();
    await expect(page.getByText("Không phát được video này")).toBeVisible();
    broken = false;
    await playButton(page, 1).tap();
    await expect(stopButton(page, 1)).toBeVisible();
  });

  test("Bấm thêm khi video đang mở không làm video dừng", async ({ page }) => {
    let release = () => {};
    const waiting = new Promise<void>((resolve) => (release = resolve));
    await page.route(VIDEO_URL, async (route) => {
      await waiting;
      await sendClip(route);
    });
    await page.goto("/trends");
    await playButton(page, 1).tap();
    await playButton(page, 1).tap();
    release();
    await expect(stopButton(page, 1)).toBeVisible();
  });

  test("Xem nhiều video chỉ giữ 3 video gần nhất và chỉ một video phát", async ({ page }) => {
    await page.route(VIDEO_URL, sendClip);
    await page.goto("/trends");
    for (let n = 1; n <= E2E_TREND_COUNT; n += 1) {
      await playButton(page, n).tap();
      await expect(stopButton(page, n)).toBeVisible();
    }
    const videos = await page
      .locator("article video")
      .evaluateAll((all: HTMLVideoElement[]) => all.map((v) => ({ loaded: v.readyState > 0, playing: !v.paused })));
    expect(videos.filter((v) => v.loaded)).toHaveLength(3);
    expect(videos.filter((v) => v.playing)).toHaveLength(1);
  });

  test("Trend không lưu được video thì có đường mở trang gốc", async ({ page }) => {
    await page.goto("/trends");
    await expect(page.getByRole("link", { name: `Xem ${E2E_TREND_PREFIX} gốc trên CapCut` })).toHaveAttribute(
      "href",
      /^https:\/\/www\.capcut\.com\/template-detail\//,
    );
  });
});
