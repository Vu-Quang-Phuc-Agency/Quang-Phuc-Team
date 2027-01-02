/**
 * Removes the accounts, uploaded test files and saved sessions created by `e2e-seed.ts`.
 * Run automatically by `pnpm e2e`; can also be run manually with `pnpm e2e:clean`.
 */
import { rm } from "node:fs/promises";
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { fileBlobs, files, memberApplications, users } from "@/db/schema";
import { E2E_ACCOUNTS, E2E_APPLICANT } from "../e2e/credentials";
import { prepareThongtinFormSettings, removeE2eFeedback, removeE2eTrends } from "../e2e/cleanup-data";
import { skipUnsafeE2eCleanup } from "../e2e/db-guard";

async function main() {
  if (skipUnsafeE2eCleanup()) return;
  const usernames = [...E2E_ACCOUNTS.map((account) => account.username), E2E_APPLICANT.username];
  const targets = await db.select({ id: users.id }).from(users).where(inArray(users.username, usernames));
  const ids = targets.map((target) => target.id);

  if (ids.length > 0) {
    const removedFiles = await db
      .delete(files)
      .where(inArray(files.uploadedBy, ids))
      .returning({ storageKey: files.storageKey });
    const dbKeys = removedFiles.filter((file) => file.storageKey.startsWith("db/")).map((file) => file.storageKey);
    if (dbKeys.length > 0) await db.delete(fileBlobs).where(inArray(fileBlobs.key, dbKeys));
    for (const file of removedFiles) {
      await rm(path.join(process.cwd(), "storage", file.storageKey), { force: true });
    }
  }

  const deleted = await db.delete(users).where(inArray(users.username, usernames)).returning({ id: users.id });
  await db.delete(memberApplications).where(eq(memberApplications.capcutId, E2E_APPLICANT.capcutId));
  await removeE2eFeedback();
  await prepareThongtinFormSettings();
  await removeE2eTrends();
  await rm(path.join(process.cwd(), "e2e", ".auth"), { recursive: true, force: true });
  console.log(`🧹 Removed ${deleted.length} E2E account(s)`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
