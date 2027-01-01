import { readFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";
import { BLOB_DIR, BLOB_PREFIX, listFiles } from "./lib";

/**
 * Second half of a restore (docs/06-deploy.md §0.4): puts the copied pictures back into an empty `file_blobs`.
 * Takes its own variable, so it can never write to the database the web is using by accident.
 */
async function main() {
  const target = process.env.RESTORE_DB_URL;
  if (!target) throw new Error("Hãy đặt RESTORE_DB_URL là database mới, đang trống.");
  if (target === process.env.DB_URL) throw new Error("RESTORE_DB_URL đang trùng database của web. Dừng lại.");
  const client = new Client({ connectionString: target });
  await client.connect();
  try {
    const existing = new Set(
      (await client.query<{ key: string }>("select key from file_blobs")).rows.map((r) => r.key),
    );
    const names = [...(await listFiles(BLOB_DIR)).keys()].filter((name) => !existing.has(BLOB_PREFIX + name));
    for (const name of names) {
      await client.query("insert into file_blobs (key, data) values ($1, $2) on conflict (key) do nothing", [
        BLOB_PREFIX + name,
        await readFile(path.join(BLOB_DIR, name)),
      ]);
    }
    console.log(`Đã đưa lại ${names.length} ảnh, ${existing.size} ảnh đã có sẵn.`);
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
