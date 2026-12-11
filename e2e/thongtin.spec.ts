import { expect, test } from "@playwright/test";
import { E2E_FEEDBACK_PREFIX } from "./credentials";

const APPLICANT = {
  username: "e2eapplicant",
  password: "E2eApplicant!2026",
} as const;

const ATTACHMENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.describe("Cổng thông tin /thongtin", () => {
  test.beforeEach(async ({ page }) => {
    const last = Math.floor(Math.random() * 250) + 2;
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${last}` });
  });

  test("khách xem được biểu mẫu và tra cứu hồ sơ", async ({ page }) => {
    await page.goto("/thongtin");
    await expect(page.getByRole("heading", { level: 1, name: /Gia nhập|Góp ý cùng/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Tra cứu hồ sơ" })).toBeVisible();
    const lookup = page.locator("#tra-cuu");
    await expect(lookup.getByLabel("Mã hồ sơ")).toBeVisible();
    await expect(lookup.locator("#lookup-password")).toBeVisible();
  });

  test("gửi hồ sơ, bổ sung, duyệt và đăng nhập", async ({ page, browser }) => {
    test.setTimeout(120_000);
    await page.goto("/thongtin");
    const form = page.locator("#bieu-mau");
    test.skip(
      (await form.getByRole("heading", { name: "Biểu mẫu đăng ký đang tạm đóng" }).count()) > 0,
      "Biểu mẫu đăng ký đang tạm đóng",
    );

    await form.locator("#reg-username").fill(APPLICANT.username);
    await form.locator("#reg-password").fill(APPLICANT.password);
    await form.locator("#reg-confirm-password").fill(APPLICANT.password);
    await form.locator("#reg-full-name").fill("E2E Applicant");
    await form.locator("#reg-phone").fill("0912345678");
    await form.locator("#reg-zalo-phone").fill("0912345678");
    await form.locator("#reg-zalo-name").fill("E2E Applicant");
    await form.locator("#reg-department").selectOption({ label: "Edit CapCut" });
    await form.locator("#reg-experience").selectOption({ label: "Mới bắt đầu (dưới 3 tháng)" });
    await form.locator("#reg-availability").selectOption({ label: "Buổi tối" });
    await form.getByText("Cắt ghép cơ bản", { exact: true }).click();
    await form.locator("#reg-reason").fill("Tôi muốn tham gia để học hỏi và đóng góp cho team trong thời gian tới.");
    await form.getByRole("checkbox", { name: /Tôi xác nhận các thông tin/ }).check();
    await form.getByRole("checkbox", { name: /Tôi đồng ý để ban quản trị/ }).check();
    await form.getByRole("button", { name: "Gửi hồ sơ tham gia" }).click();

    await expect(page.getByRole("heading", { name: "Đã gửi hồ sơ" })).toBeVisible();
    const code = (
      await page
        .getByText(/HS-\d{6}-[A-Z0-9]{6}/)
        .first()
        .textContent()
    )?.trim();
    expect(code).toBeTruthy();
    if (!code) return;

    const guestLookup = page.locator("#tra-cuu");
    await guestLookup.getByLabel("Mã hồ sơ").fill(code);
    await guestLookup.locator("#lookup-password").fill(APPLICANT.password);
    await guestLookup.getByRole("button", { name: "Xem hồ sơ" }).click();
    await expect(guestLookup.getByRole("heading", { name: "E2E Applicant" })).toBeVisible();
    await expect(guestLookup.getByText("Chờ duyệt").first()).toBeVisible();

    const ownerContext = await browser.newContext({ storageState: "e2e/.auth/e2eowner.json" });
    const owner = await ownerContext.newPage();
    const openApplication = async () => {
      await owner.goto("/admin/applications");
      await owner.locator("li").filter({ hasText: "E2E Applicant" }).getByRole("button").click();
      return owner.getByRole("dialog");
    };

    let sheet = await openApplication();
    await sheet.getByRole("button", { name: "Yêu cầu bổ sung" }).click();
    await sheet.getByRole("checkbox", { name: "Số điện thoại" }).check();
    await sheet.getByLabel("Nội dung cần bổ sung").fill("Vui lòng cập nhật số điện thoại đang dùng.");
    await sheet.getByRole("button", { name: "Gửi yêu cầu" }).click();
    await expect(owner.getByText("Đã gửi yêu cầu bổ sung.")).toBeVisible();

    await page.reload();
    const updateLookup = page.locator("#tra-cuu");
    await updateLookup.getByLabel("Mã hồ sơ").fill(code);
    await updateLookup.locator("#lookup-password").fill(APPLICANT.password);
    await updateLookup.getByRole("button", { name: "Xem hồ sơ" }).click();
    await expect(updateLookup.getByText("Cần bổ sung").first()).toBeVisible();
    await expect(updateLookup.getByText("Vui lòng cập nhật số điện thoại đang dùng.").first()).toBeVisible();
    await updateLookup.locator("#lookup-phone").fill("0987654321");
    await updateLookup.getByRole("button", { name: "Gửi thông tin bổ sung" }).click();
    await expect(
      updateLookup.getByText("Đã gửi thông tin bổ sung. Ban quản trị sẽ xem xét lại hồ sơ của bạn."),
    ).toBeVisible();
    await expect(updateLookup.getByText("Đang xem xét").first()).toBeVisible();

    sheet = await openApplication();
    await sheet.getByRole("button", { name: "Duyệt hồ sơ" }).click();
    await sheet.getByRole("button", { name: "Xác nhận duyệt" }).click();
    await expect(owner.getByText("Đã duyệt hồ sơ và tạo tài khoản.")).toBeVisible();
    await ownerContext.close();

    const applicantContext = await browser.newContext();
    const applicant = await applicantContext.newPage();
    await applicant.goto("/login");
    await applicant.getByLabel("Tên đăng nhập hoặc email").fill(APPLICANT.username);
    await applicant.getByLabel("Mật khẩu", { exact: true }).fill(APPLICANT.password);
    await applicant.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(applicant).toHaveURL("/overview");
    // The first dev-server compile of /overview can exceed the default expect timeout.
    await expect(applicant.getByRole("heading", { level: 1 })).toHaveText("E2E Applicant", { timeout: 60_000 });
    await applicantContext.close();
  });

  test("tra cứu sai trả thông báo chung, không lộ hồ sơ", async ({ page }) => {
    await page.goto("/thongtin");
    const lookup = page.locator("#tra-cuu");
    await lookup.getByLabel("Mã hồ sơ").fill("HS-000000-ABC234");
    await lookup.locator("#lookup-password").fill("khongdung123");
    await lookup.getByRole("button", { name: "Xem hồ sơ" }).click();
    await expect(lookup.getByRole("alert")).toHaveText("Mã hồ sơ hoặc mật khẩu chưa đúng.");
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
