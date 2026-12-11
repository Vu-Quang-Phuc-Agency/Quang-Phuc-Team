import { expect, test } from "@playwright/test";

test.use({ storageState: "e2e/.auth/e2emember.json" });

test("iPhone thấy hướng dẫn cài app", async ({ page }) => {
  await page.goto("/profile");

  await expect(page.getByText("Cài app lên điện thoại")).toBeVisible();
  await expect(page.getByText("Thêm vào Màn hình chính")).toBeVisible();
});
