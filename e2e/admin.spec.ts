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

  test("Cấp rồi gỡ quyền Admin cho thành viên", async ({ page, browser }) => {
    await page.goto("/admin/members");
    await page.getByRole("link", { name: /E2E Member/ }).click();
    const roles = page.getByRole("group", { name: "Quyền của thành viên" });
    await roles.getByRole("button", { name: "Admin" }).click();
    await page.getByRole("button", { name: "Cấp quyền Admin" }).click();
    await expect(page.getByText("E2E Member đã là Admin.")).toBeVisible();

    // The new admin reaches the admin area right away, without signing in again.
    const member = await browser.newContext({ storageState: "e2e/.auth/e2emember.json" });
    const memberPage = await member.newPage();
    await memberPage.goto("/admin/settings");
    await expect(memberPage.getByRole("heading", { name: "Cài đặt", level: 1 })).toBeVisible();

    await roles.getByRole("button", { name: "Thành viên" }).click();
    await page.getByRole("button", { name: "Gỡ quyền Admin" }).click();
    await expect(page.getByText("E2E Member đã về quyền Thành viên.")).toBeVisible();
    await memberPage.goto("/admin/settings");
    await expect(memberPage.getByRole("heading", { name: "Cài đặt", level: 1 })).toHaveCount(0);
    await member.close();
  });

  test("Không tự đổi quyền của chính mình", async ({ page }) => {
    await page.goto("/admin/members");
    await page.getByRole("link", { name: /E2E Owner/ }).click();
    await expect(page.getByText("Bạn không tự đổi quyền của mình được.", { exact: false })).toBeVisible();
    await expect(page.getByRole("group", { name: "Quyền của thành viên" })).toHaveCount(0);
  });
});
