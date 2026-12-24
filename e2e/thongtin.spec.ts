import { expect, test, type Page } from "@playwright/test";
import { E2E_APPLICANT, E2E_FEEDBACK_PREFIX } from "./credentials";

const NEW_PASSWORD = "E2eApplicant!2026";

const ATTACHMENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

async function fillRegistration(page: Page) {
  await page.locator("#reg-fullName").fill(E2E_APPLICANT.fullName);
  await page.locator("#reg-phone").fill("+84 912 345 678");
  await page.locator("#reg-capcutId").fill(E2E_APPLICANT.capcutId);
  await page.locator("#reg-capcutUid").fill(E2E_APPLICANT.capcutUid);
  await page.locator("#reg-birthDate").fill("2003-05-21");
  await page.locator("#reg-region").selectOption("central");
  await page.locator("#reg-contactEmail").fill(E2E_APPLICANT.contactEmail);
  await page.getByRole("checkbox", { name: /Tôi xác nhận các thông tin/ }).check();
  await page.getByRole("checkbox", { name: /Tôi đồng ý để Agency/ }).check();
}

test.describe("Cổng thông tin /thongtin", () => {
  test.beforeEach(async ({ page }) => {
    const last = Math.floor(Math.random() * 250) + 2;
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${last}` });
  });

  test("form báo lỗi từng ô và không hỏi mật khẩu", async ({ page }) => {
    await page.goto("/thongtin");
    await expect(page.getByRole("heading", { name: "Điền thông tin đăng ký" })).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);

    await page.getByRole("button", { name: "Kiểm tra và gửi hồ sơ" }).click();
    for (const message of [
      "Hãy nhập họ và tên.",
      "Hãy nhập số điện thoại.",
      "Hãy nhập CapCut ID.",
      "Hãy nhập CapCut UID.",
      "Hãy chọn ngày sinh.",
      "Hãy chọn khu vực đang ở.",
      "Hãy nhập email liên hệ.",
    ]) {
      await expect(page.getByText(message)).toBeVisible();
    }
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("gửi hồ sơ, admin sửa, duyệt và thành viên đăng nhập", async ({ page, browser }) => {
    test.setTimeout(240_000);
    await page.goto("/thongtin");
    await fillRegistration(page);

    // Going back from the review step keeps everything that was typed.
    const review = page.getByRole("dialog", { name: "Kiểm tra kỹ trước khi gửi" });
    await page.getByRole("button", { name: "Kiểm tra và gửi hồ sơ" }).click();
    await expect(review.getByText("0912345678")).toBeVisible();
    await expect(review.getByText(E2E_APPLICANT.capcutUid)).toBeVisible();
    await expect(review.getByText("21/05/2003")).toBeVisible();
    await expect(review.getByText("Miền Trung")).toBeVisible();
    await review.getByRole("button", { name: "Quay lại sửa" }).click();
    await expect(page.locator("#reg-fullName")).toHaveValue(E2E_APPLICANT.fullName);

    await page.getByRole("button", { name: "Kiểm tra và gửi hồ sơ" }).click();
    await review.getByRole("button", { name: "Xác nhận và gửi" }).click();
    await expect(page.getByRole("heading", { name: "Đã gửi hồ sơ" })).toBeVisible();
    await expect(page.getByText(/HS-\d{6}-[A-Z0-9]{6}/).first()).toBeVisible();

    // The same phone/UID cannot be submitted twice, and the message names no field owner.
    await page.reload();
    await fillRegistration(page);
    await page.getByRole("button", { name: "Kiểm tra và gửi hồ sơ" }).click();
    await review.getByRole("button", { name: "Xác nhận và gửi" }).click();
    await expect(page.getByText(/Số điện thoại hoặc CapCut UID này đã được dùng/)).toBeVisible();

    const ownerContext = await browser.newContext({ storageState: "e2e/.auth/e2eowner.json" });
    const owner = await ownerContext.newPage();
    await owner.goto("/admin/applications");
    await owner.locator("li").filter({ hasText: E2E_APPLICANT.fullName }).getByRole("button").click();
    const sheet = owner.getByRole("dialog");
    await sheet.getByRole("button", { name: "Sửa thông tin" }).click();
    await sheet.locator("#app-edit-capcutUid").fill(E2E_APPLICANT.fixedUid);
    await sheet.getByRole("button", { name: "Lưu thông tin" }).click();
    await expect(sheet.getByText(`${E2E_APPLICANT.capcutUid} → ${E2E_APPLICANT.fixedUid}`)).toBeVisible();

    await sheet.getByRole("button", { name: "Duyệt hồ sơ" }).click();
    await expect(sheet.getByLabel("Tên đăng nhập")).toHaveValue(E2E_APPLICANT.username);
    await sheet.getByRole("button", { name: "Xác nhận duyệt" }).click();
    await expect(sheet.getByText("Mật khẩu tạm", { exact: true })).toBeVisible();
    await expect(sheet.getByText("Mật khẩu tạm", { exact: true })).toBeInViewport();
    const tempPassword = (await sheet.locator("dd.font-mono").textContent())?.trim() ?? "";
    expect(tempPassword.length).toBeGreaterThan(5);

    // Shown once: reopening the application never brings the password back.
    await owner.reload();
    await owner.locator("li").filter({ hasText: E2E_APPLICANT.fullName }).getByRole("button").click();
    await expect(sheet.getByRole("link", { name: /Mở hồ sơ thành viên/ })).toBeVisible();
    await expect(sheet.getByText(tempPassword)).toHaveCount(0);
    await ownerContext.close();

    const memberContext = await browser.newContext();
    const member = await memberContext.newPage();
    await member.goto("/login");
    await member.getByLabel("Tên đăng nhập hoặc email").fill(E2E_APPLICANT.username);
    await member.getByLabel("Mật khẩu", { exact: true }).fill(tempPassword);
    await member.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(member).toHaveURL(/\/change-password$/, { timeout: 60_000 });
    const passwords = member.locator('input[type="password"]');
    const count = await passwords.count();
    await passwords.nth(0).fill(count === 3 ? tempPassword : NEW_PASSWORD);
    for (let index = 1; index < count; index += 1) await passwords.nth(index).fill(NEW_PASSWORD);
    await member.locator('button[type="submit"]').click();
    await expect(member).toHaveURL(/\/overview$/, { timeout: 60_000 });

    await member.goto("/profile");
    await expect(member.getByText(E2E_APPLICANT.fixedUid).first()).toBeVisible({ timeout: 60_000 });
    await expect(member.getByText("21/05/2003")).toBeVisible();
    await expect(member.getByText("Miền Trung")).toBeVisible();
    await memberContext.close();
  });

  test("góp ý kèm tệp: khách gửi, quản trị xử lý", async ({ page, browser }) => {
    test.setTimeout(120_000);
    const title = `${E2E_FEEDBACK_PREFIX} ${Date.now()}`;
    const ownerContext = await browser.newContext({ storageState: "e2e/.auth/e2eowner.json" });
    const owner = await ownerContext.newPage();

    try {
      await owner.goto("/admin/forms");
      await owner.getByRole("group", { name: "Chế độ biểu mẫu" }).getByRole("button", { name: "Góp ý" }).click();
      await owner.getByRole("button", { name: "Lưu cấu hình biểu mẫu" }).click();
      await expect(owner.getByText("Đã lưu cấu hình biểu mẫu.")).toBeVisible();

      await page.goto("/thongtin");
      await expect(page.getByRole("heading", { level: 1, name: /Góp ý cùng/ })).toBeVisible();
      const form = page.locator("#bieu-mau");
      await form.locator("#fb-name").fill("E2E Feedback");
      await form.locator("#fb-contact").fill("e2e-feedback@example.com");
      await form.locator("#fb-title").fill(title);
      await form.locator("#fb-category").selectOption("bug");
      await form.locator("#fb-content").fill("Nút tải ảnh trên trang tư liệu bị lỗi khi mở bằng điện thoại.");
      await form.locator("#fb-file").setInputFiles({
        name: "e2e-feedback.png",
        mimeType: "image/png",
        buffer: ATTACHMENT,
      });
      await form.getByRole("button", { name: "Gửi góp ý" }).click();
      await expect(page.getByRole("heading", { name: "Đã gửi góp ý" })).toBeVisible();
      const code = (
        await page
          .getByText(/PB-\d{6}-[A-Z0-9]{6}/)
          .first()
          .textContent()
      )?.trim();
      expect(code).toBeTruthy();

      await owner.goto("/admin/feedback");
      await owner.locator("li").filter({ hasText: title }).getByRole("button").click();
      const sheet = owner.getByRole("dialog");
      await expect(sheet.getByText("e2e-feedback.png")).toBeVisible();
      await sheet.getByLabel("Trạng thái xử lý").selectOption("in_progress");
      await sheet.getByLabel("Ghi chú xử lý (nội bộ)").fill("Đã tiếp nhận, sẽ kiểm tra trên điện thoại.");
      await sheet.getByRole("button", { name: "Lưu ghi chú & trạng thái" }).click();
      await expect(owner.getByText("Đã cập nhật góp ý.")).toBeVisible();
      await expect(sheet.getByText("Đang xử lý").first()).toBeVisible();
    } finally {
      try {
        await owner.goto("/admin/forms");
        await owner
          .getByRole("group", { name: "Chế độ biểu mẫu" })
          .getByRole("button", { name: "Đăng ký thành viên" })
          .click();
        await owner.getByRole("button", { name: "Lưu cấu hình biểu mẫu" }).click();
        await expect(owner.getByText("Đã lưu cấu hình biểu mẫu.")).toBeVisible();
      } catch {
        // The seed resets the form mode on the next run anyway.
      }
      await ownerContext.close();
    }
  });
});
