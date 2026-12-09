import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test.describe("Xác thực", () => {
  test("khách bị chuyển về trang đăng nhập", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
  });

  test("owner đăng nhập và thấy trang chủ", async ({ page }) => {
    await signIn(page, "e2eowner");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("E2E Owner");
  });

  test.describe("member", () => {
    test.use({ storageState: "e2e/.auth/e2emember.json" });

    test("member không vào được khu quản trị", async ({ page }) => {
      const response = await page.goto("/quan-tri");
      expect(response?.status()).toBe(404);
    });
  });
});
