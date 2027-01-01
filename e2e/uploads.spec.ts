import { expect, test } from "@playwright/test";

test.describe("Admin", () => {
  // Saved sign-in: the web allows only a few sign-ins per address every 15 minutes.
  test.use({ storageState: "e2e/.auth/e2eowner.json" });

  test("Trang tạo video vừa màn hình nhỏ và khóa nút lưu khi tệp đang tải lên", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/admin/guides/new", { waitUntil: "networkidle" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    let answer = () => {};
    const waiting = new Promise<void>((resolve) => (answer = resolve));
    await page.route("**/api/upload", async (route) => {
      await waiting;
      await route.fulfill({
        status: 400,
        json: { ok: false, error: { code: "VALIDATION_ERROR", message: "Tệp thử." } },
      });
    });
    const save = page.getByRole("button", { name: "Tạo video (nháp)" });
    const picker = page.locator('input[type="file"][accept*="video/mp4"]');
    const clip = { name: "clip.mp4", mimeType: "video/mp4", buffer: Buffer.from("clip") };
    await expect(save).toBeEnabled();
    await picker.setInputFiles(clip);
    await expect(save).toBeDisabled();
    answer();
    await expect(page.getByText("Tệp thử.")).toBeVisible();
    await expect(save).toBeEnabled();
    // Emptied, so picking the very same file again is noticed by the browser.
    expect(await picker.inputValue()).toBe("");
  });

  test("Admin bật và tắt tự dọn trend cũ", async ({ page }) => {
    await page.goto("/admin/trends", { waitUntil: "networkidle" });
    const auto = page.getByRole("checkbox", { name: "Tự dọn mỗi ngày" });
    await expect(auto).not.toBeChecked();
    await auto.click();
    await page.getByRole("dialog").getByRole("button", { name: /Bật/ }).click();
    await expect(auto).toBeChecked();
    await auto.click();
    await expect(auto).not.toBeChecked();
  });
});

test.describe("Thành viên", () => {
  test.use({ storageState: "e2e/.auth/e2emember.json" });

  test("Thành viên không gửi được tệp nội dung", async ({ page }) => {
    await page.goto("/overview");
    const status = await page.evaluate(async () => {
      const response = await fetch(`/api/upload/part?id=${crypto.randomUUID()}&index=0`, { method: "POST", body: "x" });
      return response.status;
    });
    expect(status).toBe(403);
  });
});
