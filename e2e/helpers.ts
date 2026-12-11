import { expect, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "./credentials";

export async function signIn(page: Page, username: string) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Tên đăng nhập hoặc email").fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL("/overview");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}
