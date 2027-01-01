import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("Admin xem trang hệ thống và quản lý dịch vụ theo dõi", async ({ page }) => {
  const name = `E2E dịch vụ ${Date.now().toString().slice(-6)}`;
  const inTenDays = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  await signIn(page, "e2eowner");
  await page.goto("/admin/system");
  await expect(page.getByRole("progressbar", { name: "Database Neon" })).toBeVisible();
  await expect(page.getByText("VPS vpssieutoc", { exact: true })).toBeVisible();
  if (process.env.E2E_SHOT_DIR) {
    await page.screenshot({ path: `${process.env.E2E_SHOT_DIR}/system-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: `${process.env.E2E_SHOT_DIR}/system-mobile.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1280, height: 800 });
  }

  await page.getByRole("button", { name: "Thêm", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Lưu" }).click();
  await expect(sheet.getByText("Hãy nhập tên dịch vụ.")).toBeVisible();
  await sheet.getByLabel("Tên dịch vụ").fill(name);
  await sheet.getByLabel("Ngày hết hạn").fill(inTenDays);
  await sheet.getByRole("button", { name: "Lưu" }).click();

  const row = page.getByRole("listitem").filter({ hasText: name });
  await expect(row.getByText(/Còn (9|10|11) ngày/)).toBeVisible();

  await row.getByRole("button", { name: "Sửa" }).click();
  await sheet.getByLabel("Ngày hết hạn").fill("");
  await sheet.getByRole("button", { name: "Lưu" }).click();
  await expect(row.getByText("Chưa nhập ngày")).toBeVisible();

  await row.getByRole("button", { name: `Xóa ${name}` }).click();
  await sheet.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(row).toHaveCount(0);
});

test("Thành viên không mở được trang hệ thống", async ({ page }) => {
  await signIn(page, "e2emember");
  await page.goto("/admin/system");
  await expect(page.getByRole("heading", { name: "Hệ thống & dữ liệu" })).toHaveCount(0);
});
