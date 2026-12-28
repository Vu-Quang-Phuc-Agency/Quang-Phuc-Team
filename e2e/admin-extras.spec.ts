import { expect, test } from "@playwright/test";

test.use({ storageState: "e2e/.auth/e2eowner.json" });

test("Admin thêm, đổi tên và xóa danh mục; tab trend luôn hiện", async ({ page }) => {
  const name = `E2E Mẹo ${Date.now().toString().slice(-6)}`;
  await page.goto("/admin/articles");
  await page.getByRole("button", { name: "Danh mục" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: /Danh mục · Tư liệu quý/ })).toBeVisible();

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

test("Admin gửi thông báo cho team và thành viên thấy trong chuông", async ({ page, browser }) => {
  const title = `E2E thông báo ${Date.now().toString().slice(-6)}`;
  await page.goto("/admin/announcements");
  await page.getByLabel("Tiêu đề").fill(title);
  await page.getByLabel("Mở trang khi bấm (không bắt buộc)").fill("https://example.com");
  await page.getByRole("button", { name: "Gửi thông báo" }).click();
  await expect(page.getByText("Chỉ dùng đường dẫn trong web", { exact: false })).toBeVisible();
  await page.getByLabel("Mở trang khi bấm (không bắt buộc)").fill("/trends");
  await page.getByRole("button", { name: "Gửi thông báo" }).click();
  await page.getByRole("button", { name: "Gửi ngay" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: title })).toBeVisible();

  const member = await browser.newContext({ storageState: "e2e/.auth/e2emember.json" });
  const memberPage = await member.newPage();
  await memberPage.goto("/overview");
  await memberPage
    .getByRole("button", { name: /Thông báo/ })
    .first()
    .click();
  await expect(memberPage.getByText(title)).toBeVisible();
  await member.close();
});

test("Admin xóa nhật ký tải cũ", async ({ page }) => {
  await page.goto("/admin/downloads");
  await expect(page.getByRole("heading", { name: "Nhật ký tải" })).toBeVisible();
  await page.getByLabel("Dọn nhật ký cũ").selectOption("90");
  await page.getByRole("button", { name: "Xóa nhật ký cũ" }).click();
  await expect(page.getByRole("dialog").getByText("Xóa nhật ký cũ hơn 90 ngày?")).toBeVisible();
  await page.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
  await expect(page.getByText(/Đã xóa|Không có dòng nào để xóa/)).toBeVisible();
});
