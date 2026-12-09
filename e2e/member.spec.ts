import { expect, test } from "@playwright/test";

test.use({ storageState: "e2e/.auth/e2emember.json" });

const MEMBER_PAGES = [
  { path: "/hoc", heading: "Học" },
  { path: "/trend", heading: "Trend" },
  { path: "/tai", heading: "Tải TikTok" },
  { path: "/toi", heading: "Tôi" },
] as const;

test.describe("Khu thành viên", () => {
  for (const item of MEMBER_PAGES) {
    test(`${item.heading} mở được`, async ({ page }) => {
      await page.goto(item.path);
      await expect(page.getByRole("heading", { name: item.heading, level: 1 })).toBeVisible();
    });
  }

  test("Cập nhật ID CapCut trong hồ sơ", async ({ page }) => {
    await page.goto("/toi");
    await page.getByRole("button", { name: "Sửa hồ sơ" }).click();
    await page.getByLabel("ID CapCut").fill("member-capcut-01");
    await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
    await expect(page.getByText("member-capcut-01")).toBeVisible();
  });

  test("xem được thiết bị đang đăng nhập", async ({ page }) => {
    await page.goto("/toi/bao-mat");
    await expect(page.getByRole("heading", { name: "Thiết bị & phiên đăng nhập", level: 1 })).toBeVisible();
    await expect(page.getByText("Thiết bị này", { exact: true })).toBeVisible();
  });
});
