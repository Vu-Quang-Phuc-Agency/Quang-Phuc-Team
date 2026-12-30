/**
 * Moves legacy images out of the database (`file_blobs`) onto the server's disk, so viewing them no
 * longer consumes database transfer. Dry run by default.
 *
 *   tsx --conditions=react-server --env-file=.env scripts/move-blobs.ts                 # count only
 *   tsx ... scripts/move-blobs.ts --apply --out <dir> --ssh qpteam-vps                  # export, copy, switch
 *
 * The exported files stay in <dir> as a local backup. Blobs are NOT deleted from the database.
 * Safe to run again: rows already switched are skipped. Without --ssh, <dir> must be the storage root.
 */
import { execFileSync } from "node:child_process";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq, like, sql } from "drizzle-orm";
import { db } from "@/db";
import { fileBlobs, files } from "@/db/schema";

const REMOTE_ROOT = "C:/qpteam/storage";
const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main() {
  const rows = await db
    .select({
      id: files.id,
      key: files.storageKey,
      mime: files.mime,
      size: files.sizeBytes,
      createdAt: files.createdAt,
    })
    .from(files)
    .where(like(files.storageKey, "db/%"));
  const totalMb = rows.reduce((sum, row) => sum + row.size, 0) / 1024 / 1024;
  console.log(`${rows.length} file(s) still in the database, ${totalMb.toFixed(0)} MB`);

  if (!process.argv.includes("--apply") || rows.length === 0) return;
  const out = option("--out");
  if (!out) throw new Error("--apply needs --out <dir>");
  const ssh = option("--ssh");

  const moved: { id: string; key: string; size: number }[] = [];
  for (const [index, row] of rows.entries()) {
    const ext = EXTENSIONS[row.mime];
    if (!ext) {
      console.warn(`skip ${row.id}: unexpected type ${row.mime}`);
      continue;
    }
    const year = String(row.createdAt.getUTCFullYear());
    const month = String(row.createdAt.getUTCMonth() + 1).padStart(2, "0");
    const key = path.posix.join("image", year, month, `${row.id}.${ext}`);
    const target = path.join(out, key);
    // A file exported by an earlier, interrupted run is reused to save database transfer.
    const existing = await stat(target).catch(() => null);
    if (existing?.size !== row.size) {
      const [blob] = await db.select({ data: fileBlobs.data }).from(fileBlobs).where(eq(fileBlobs.key, row.key));
      if (!blob || blob.data.byteLength !== row.size) {
        console.warn(`skip ${row.id}: data missing or wrong size`);
        continue;
      }
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, blob.data);
    }
    moved.push({ id: row.id, key, size: row.size });
    if ((index + 1) % 50 === 0) console.log(`exported ${index + 1}/${rows.length}`);
  }
  if (moved.length === 0) return;

  if (ssh) {
    execFileSync("scp", ["-r", path.join(out, "image"), `${ssh}:${REMOTE_ROOT}/`], { stdio: "inherit" });
    const listing = execFileSync(
      "ssh",
      [ssh, `Get-ChildItem -Recurse -File '${REMOTE_ROOT}/image' | ForEach-Object { $_.Name + ' ' + $_.Length }`],
      { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 },
    );
    const remote = new Set(listing.split(/\r?\n/).map((line) => line.trim()));
    const missing = moved.filter((file) => !remote.has(`${path.posix.basename(file.key)} ${file.size}`));
    if (missing.length > 0) throw new Error(`${missing.length} file(s) not verified on the server; nothing changed`);
  }

  await db.transaction(async (tx) => {
    for (const file of moved) {
      await tx.update(files).set({ storageKey: file.key }).where(eq(files.id, file.id));
    }
  });
  const [left] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(files)
    .where(like(files.storageKey, "db/%"));
  console.log(`switched ${moved.length} file(s) to disk, ${left?.count ?? 0} left in the database`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
