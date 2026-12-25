import { expect, test } from "@playwright/test";

/** Reads two real public templates: one from the team's own channel, one without the team hashtag. */
const TEAM_LINK_TEXT =
  "I found this amazing template in CapCut. Tap the link to try it out! https://www.capcut.com/tv2/ZStJ4ubEE/ NHẠC CHÁY";
const OTHER_LINK = "https://www.capcut.com/template-detail/7267710111722917121";

test("Mẫu CapCut: gửi link, xác nhận kênh, tính tổng và xếp hạng", async ({ browser }) => {
  const memberContext = await browser.newContext({ storageState: "e2e/.auth/e2emember.json" });
  const member = await memberContext.newPage();
  await member.goto("/templates");
  await expect(member.getByRole("heading", { name: "Mẫu CapCut", level: 1 })).toBeVisible();

  const box = member.getByLabel("Link mẫu của bạn");
  await box.fill("chưa có link");
  await member.getByRole("button", { name: "Gửi mẫu" }).click();
  await expect(member.getByText("Chưa thấy link CapCut nào")).toBeVisible();

  await box.fill(`${TEAM_LINK_TEXT}\n${OTHER_LINK}`);
  await expect(member.getByText("Tìm thấy 2 link.")).toBeVisible();
  await member.getByRole("button", { name: "Gửi mẫu" }).click();
  await expect(member.getByText("Đã thêm 1/2 mẫu")).toBeVisible();
  await expect(member.getByText("Mẫu chưa có #vqpteam")).toBeVisible();
  await expect(member.getByText("đang chờ xác nhận")).toBeVisible();
  // Not counted before the channel is confirmed.
  await expect(member.getByText("Tổng mẫu được tính").locator("..")).toContainText("0");

  await box.fill(TEAM_LINK_TEXT);
  await member.getByRole("button", { name: "Gửi mẫu" }).click();
  await expect(member.getByText("Mẫu này đã có trong danh sách.")).toBeVisible();

  await member.goto("/admin/templates");
  await expect(member.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
  await expect(member.getByRole("button", { name: "Cập nhật cả team" })).toHaveCount(0);

  const ownerContext = await browser.newContext({ storageState: "e2e/.auth/e2eowner.json" });
  const owner = await ownerContext.newPage();
  // Another member cannot claim a channel that is already bound.
  await owner.goto("/templates");
  await owner.getByLabel("Link mẫu của bạn").fill(TEAM_LINK_TEXT);
  await owner.getByRole("button", { name: "Gửi mẫu" }).click();
  await expect(owner.getByText("đã gắn với thành viên khác")).toBeVisible();

  await owner.goto("/admin/templates");
  await expect(owner.getByText("Chờ xác nhận (1)")).toBeVisible();
  await owner.getByRole("button", { name: "Xác nhận kênh" }).click();
  await expect(owner.getByText("Creator (1)")).toBeVisible();

  await member.goto("/templates");
  await expect(member.getByText("đang chờ xác nhận")).toBeHidden();
  await expect(member.getByText("Tổng mẫu được tính").locator("..")).toContainText("1");
  await member.getByRole("button", { name: "Xếp hạng" }).click();
  await expect(member.getByRole("listitem").filter({ hasText: "E2E Member" })).toContainText("1 mẫu");

  await owner.getByRole("button", { name: "Gỡ kênh của E2E Member" }).click();
  await owner.getByRole("button", { name: "Gỡ kênh và xóa mẫu" }).click();
  await expect(owner.getByText("Chưa có creator nào gửi mẫu.")).toBeVisible();

  await memberContext.close();
  await ownerContext.close();
});
