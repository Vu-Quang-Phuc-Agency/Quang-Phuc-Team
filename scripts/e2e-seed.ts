/**
 * Creates deterministic accounts and saved browser sessions for Playwright.
 * Run automatically by `pnpm e2e`; can also be run manually with `pnpm e2e:seed`.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { memberApplications, users } from "@/db/schema";
import { auth, toSyntheticEmail } from "@/lib/auth";
import { E2E_ACCOUNTS, E2E_APPLICANT, E2E_PASSWORD } from "../e2e/credentials";
import { addE2eTrends, prepareThongtinFormSettings, removeE2eFeedback } from "../e2e/cleanup-data";
import { assertSafeE2eDatabase } from "../e2e/db-guard";

function parseCookie(header: string) {
  const [pair, ...attributes] = header.split(";").map((part) => part.trim());
  const separator = pair.indexOf("=");
  const name = pair.slice(0, separator);
  const value = pair.slice(separator + 1);
  const lower = attributes.map((attribute) => attribute.toLowerCase());
  const sameSiteValue = attributes.find((attribute) => attribute.toLowerCase().startsWith("samesite="))?.split("=")[1];

  return {
    name,
    value,
    domain: "localhost",
    path: "/",
    expires: -1,
    httpOnly: lower.includes("httponly"),
    secure: lower.includes("secure"),
    sameSite: sameSiteValue === "strict" ? "Strict" : sameSiteValue === "none" ? "None" : "Lax",
  };
}

async function main() {
  assertSafeE2eDatabase();
  const usernames = [...E2E_ACCOUNTS.map((account) => account.username), E2E_APPLICANT.username];
  await db.delete(users).where(inArray(users.username, usernames));
  await db.delete(memberApplications).where(eq(memberApplications.capcutId, E2E_APPLICANT.capcutId));
  await removeE2eFeedback();
  await prepareThongtinFormSettings();
  await addE2eTrends();

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(E2E_PASSWORD);
  const authDir = path.join(process.cwd(), "e2e", ".auth");
  await mkdir(authDir, { recursive: true });

  for (const account of E2E_ACCOUNTS) {
    const user = await ctx.internalAdapter.createUser(
      {
        name: account.name,
        email: toSyntheticEmail(account.username),
        emailVerified: true,
        username: account.username,
        displayUsername: account.username,
        role: account.role,
        mustChangePassword: false,
        mustCompleteProfile: account.mustCompleteProfile,
      },
      { method: "admin" },
    );
    await ctx.internalAdapter.linkAccount({
      userId: user.id,
      providerId: "credential",
      accountId: user.id,
      password: hash,
    });

    const response = await auth.api.signInUsername({
      body: { username: account.username, password: E2E_PASSWORD },
      asResponse: true,
    });
    const setCookie = response.headers.get("set-cookie");
    if (!response.ok || !setCookie) throw new Error(`Could not create a session for ${account.username}`);

    await writeFile(
      path.join(authDir, `${account.username}.json`),
      JSON.stringify({ cookies: [parseCookie(setCookie)], origins: [] }, null, 2),
    );
    console.log(`✅ E2E ${account.username} ready`);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
