import { expect, test } from "@playwright/test";

test.use({ storageState: "e2e/.auth/e2eowner.json" });

test("Admin thêm, đổi tên và xóa danh mục; tab trend luôn hiện", async ({ page }) => {
  const name = `E2E Mẹo ${Date.now().toString().slice(-6)}`;
  await page.goto("/admin/articles");
  await page.getByRole("button", { name: "Danh mục" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: /Danh mục · Mẹo hay/ })).toBeVisible();

  await sheet.getByLabel("Tên danh mục mới").fill(name);
  await sheet.getByRole("button", { name: "Thêm" }).click();
  await expect(sheet.getByText(name, { exact: true })).toBeVisible();

  // Same name again (different case) is refused.
  await sheet.getByLabel("Tên danh mục mới").fill(name.toUpperCase());
  await sheet.getByRole("button", { name: "Thêm" }).click();
  await expect(sheet.getByText("Đã có danh mục cùng tên trong mục này.")).toBeVisible();
  await sheet.getByLabel("Tên danh mục mới").fill("");

  await sheet.getByRole("button", { name: `Đổi tên ${name}` }).click();
  await sheet.getByLabel(`Tên mới cho danh mục ${name}`).fill(`${name} mới`);
  await sheet.getByRole("button", { name: "Lưu tên" }).click();
  await expect(sheet.getByText(`${name} mới`, { exact: true })).toBeVisible();

  // The editor offers the new category.
  await page.keyboard.press("Escape");
  await page.goto("/admin/articles/new");
  await expect(page.getByLabel("Danh mục").locator("option", { hasText: `${name} mới` })).toHaveCount(1);

  await page.goto("/admin/articles");
  await page.getByRole("button", { name: "Danh mục" }).click();
  await sheet.getByRole("button", { name: `Xóa ${name} mới` }).click();
  await sheet.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(sheet.getByText(`${name} mới`, { exact: true })).toHaveCount(0);

  // An empty "Chờ duyệt" tab must not hide the other trend tabs.
  await page.goto("/admin/trends");
  await expect(
    page.getByRole("radio", { name: "Đã đăng" }).or(page.getByRole("button", { name: "Đã đăng" })),
  ).toBeVisible();
});
