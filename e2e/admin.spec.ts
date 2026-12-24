import { expect, test } from "@playwright/test";

test.use({ storageState: "e2e/.auth/e2eowner.json" });

const ADMIN_PAGES = [
  { path: "/admin", heading: "Tổng quan" },
  { path: "/admin/members", heading: "Thành viên" },
  { path: "/admin/settings", heading: "Cài đặt" },
] as const;

test.describe("Khu quản trị", () => {
  for (const item of ADMIN_PAGES) {
    test(`${item.heading} mở được`, async ({ page }) => {
      await page.goto(item.path);
      await expect(page.getByRole("heading", { name: item.heading, level: 1 })).toBeVisible();
    });
  }

  test("Chi tiết thành viên có CapCut ID", async ({ page }) => {
    await page.goto("/admin/members");
    await page.getByRole("link", { name: /E2E Member/ }).click();
    await expect(page.getByText("CapCut ID", { exact: true })).toBeVisible();
  });

  test("Cập nhật CapCut ID của thành viên", async ({ page }) => {
    await page.goto("/admin/members");
    await page.getByRole("link", { name: /E2E Member/ }).click();
    await page.getByRole("button", { name: "Sửa thông tin" }).click();
    await page.getByLabel("CapCut ID").fill("admin-capcut-01");
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(page.getByText("admin-capcut-01")).toBeVisible();
  });
});
