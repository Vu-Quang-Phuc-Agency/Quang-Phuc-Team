import { expect, test } from "@playwright/test";

test("quản trị giao việc, thành viên gửi video, quản trị duyệt", async ({ browser }) => {
  test.setTimeout(90_000);
  const title = `E2E Video ${Date.now()}`;

  const ownerContext = await browser.newContext({ storageState: "e2e/.auth/e2eowner.json" });
  const owner = await ownerContext.newPage();
  await owner.goto("/admin/tasks");
  // The board is client-rendered; wait for its first query before interacting.
  await expect(owner.getByText(/việc đang làm ·/)).toBeVisible();
  await owner.getByRole("button", { name: "Giao việc" }).first().click();
  const createDialog = owner.getByRole("dialog");
  await createDialog.getByLabel("Tiêu đề").fill(title);
  await createDialog.getByLabel("Người nhận việc").selectOption({ label: "E2E Member (@e2emember)" });
  await createDialog.getByLabel("Mô tả (không bắt buộc)").fill("Video dọc 30 giây theo trend.");
  await createDialog.getByRole("button", { name: "Giao việc" }).click();
  await expect(owner.getByText("Đã giao việc cho thành viên.")).toBeVisible();
  await ownerContext.close();

  const memberContext = await browser.newContext({ storageState: "e2e/.auth/e2emember.json" });
  const member = await memberContext.newPage();
  await member.goto("/tasks");
  const memberCard = member.locator("li").filter({ hasText: title });
  await expect(memberCard).toBeVisible();
  await memberCard.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(memberCard.getByText("Đang làm")).toBeVisible();
  await memberCard.getByRole("button", { name: "Gửi video" }).click();
  const submitDialog = member.getByRole("dialog");
  await submitDialog.getByLabel("Link video").fill("https://drive.google.com/file/e2e-video/view");
  await submitDialog.getByRole("button", { name: "Gửi video" }).click();
  await expect(member.getByText("Đã gửi video. Quản trị sẽ duyệt sớm.")).toBeVisible();
  await memberContext.close();

  const reviewContext = await browser.newContext({ storageState: "e2e/.auth/e2eowner.json" });
  const reviewer = await reviewContext.newPage();
  await reviewer.goto("/admin/tasks");
  const adminCard = reviewer.locator("li").filter({ hasText: title });
  await expect(adminCard).toBeVisible();
  await adminCard.getByRole("button", { name: "Duyệt" }).click();
  const reviewDialog = reviewer.getByRole("dialog");
  await reviewDialog.getByRole("button", { name: "Duyệt video" }).click();
  await expect(reviewer.getByText("Đã duyệt video.")).toBeVisible();
  await reviewContext.close();
});
