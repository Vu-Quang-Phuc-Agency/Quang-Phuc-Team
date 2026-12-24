import { expect, test } from "@playwright/test";

test.setTimeout(90_000);

const AVATAR = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.describe("khi tải ảnh đại diện", () => {
  test.use({ storageState: "e2e/.auth/e2eonboard.json" });

  test("thành viên mới phải hoàn thiện hồ sơ trước khi dùng app", async ({ page }) => {
    await page.goto("/overview");
    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByRole("heading", { name: "Hoàn thiện hồ sơ" })).toBeVisible();

    await page.locator("#complete-name").fill("Người Kiểm Thử");
    await page.locator("#complete-phone").fill("0901234567");
    await page.locator("#complete-birth-date").fill("2003-05-21");
    await page.locator("#complete-region").selectOption("central");
    await page.locator('input[type="file"]').setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: AVATAR,
    });

    await expect(page.getByRole("button", { name: "Đổi ảnh" })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    await expect(page.getByRole("heading", { name: "Kênh & liên hệ" })).toBeVisible();
    await page.locator("#complete-capcut").fill("e2e-capcut-01");
    await page.locator("#complete-capcut-uid").fill("7000000000000000011");
    await page.locator("#complete-tiktok").fill("https://www.tiktok.com/@e2e_onboard");
    await page.getByRole("button", { name: "Hoàn tất hồ sơ" }).click();

    await expect(page).toHaveURL(/\/overview$/, { timeout: 60_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Người Kiểm Thử");
  });
});

test.describe("khi không tải ảnh đại diện", () => {
  test.use({ storageState: "e2e/.auth/e2eonboard2.json" });

  test("thành viên mới hoàn thiện hồ sơ mà không cần ảnh đại diện", async ({ page }) => {
    await page.goto("/overview");
    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByRole("heading", { name: "Hoàn thiện hồ sơ" })).toBeVisible();

    await page.locator("#complete-name").fill("Người Không Ảnh");
    await page.locator("#complete-phone").fill("0901234568");
    await page.locator("#complete-birth-date").fill("2003-05-21");
    await page.locator("#complete-region").selectOption("central");
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    await expect(page.getByRole("heading", { name: "Kênh & liên hệ" })).toBeVisible();
    await page.getByRole("button", { name: "Quay lại" }).click();
    await expect(page.locator("#complete-name")).toHaveValue("Người Không Ảnh");
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    await page.locator("#complete-capcut").fill("e2e-capcut-02");
    await page.locator("#complete-capcut-uid").fill("7000000000000000012");
    await page.getByRole("button", { name: "Hoàn tất hồ sơ" }).click();

    await expect(page).toHaveURL(/\/overview$/, { timeout: 60_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Người Không Ảnh");
  });
});
