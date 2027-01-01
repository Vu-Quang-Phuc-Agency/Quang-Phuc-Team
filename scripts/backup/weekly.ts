import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { Client } from "pg";
import { BACKUP_DIR, BLOB_DIR, BLOB_PREFIX, keepNewest, listFiles, postgresEnv, writeWhole } from "./lib";

/**
 * Weekly copy of everything that must not be lost (docs/06-deploy.md §0.4): `pnpm backup`.
 * Only new pictures and files are downloaded: a full dump every week would use most of Neon's free transfer.
 * Files deleted on the web stay in the copy.
 */
const run = promisify(execFile);
const KEEP_DUMPS = 4;
const SSH_HOST = process.env.BACKUP_SSH_HOST?.trim() || "qpteam-vps";
const SERVER_STORAGE = "C:/qpteam/storage";
/** Trend videos, AI pictures, small copies and temporary files can all be made again. */
const SERVER_FOLDERS = ["image", "video", "document"];
const BLOB_BATCH = 5;
const PG_DUMPS = [
  "C:/Program Files/PostgreSQL/18/bin/pg_dump.exe",
  "C:/Program Files/PostgreSQL/17/bin/pg_dump.exe",
  "C:/Program Files/pgAdmin 4/runtime/pg_dump.exe",
];

/** pg_dump refuses a server newer than itself, so the newest one on this PC is used. */
async function findPgDump(): Promise<string> {
  const chosen = process.env.PG_DUMP_PATH?.trim();
  if (chosen) return chosen;
  const found = await Promise.all(
    PG_DUMPS.filter((file) => existsSync(file)).map(async (file) => {
      const { stdout } = await run(file, ["--version"]);
      return { file, version: Number.parseFloat(/(\d+(\.\d+)?)/.exec(stdout)?.[1] ?? "0") };
    }),
  );
  const newest = found.sort((a, b) => b.version - a.version)[0];
  if (!newest) throw new Error("Không tìm thấy pg_dump. Cài PostgreSQL hoặc đặt PG_DUMP_PATH.");
  return newest.file;
}

/** What the tool itself said, not the command line Node puts in front. */
function describe(error: unknown): string {
  const stderr = typeof error === "object" && error !== null && "stderr" in error ? String(error.stderr).trim() : "";
  const message = stderr || (error instanceof Error ? error.message : String(error));
  return message.split(/\r?\n/).slice(0, 3).join(" ").slice(0, 300);
}

async function dumpDatabase(databaseUrl: string): Promise<number> {
  const tool = await findPgDump();
  const dir = path.join(BACKUP_DIR, "db");
  await mkdir(dir, { recursive: true });
  const day = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10).replaceAll("-", "");
  const target = path.join(dir, `weekly-${day}.dump`);
  const options = ["-w", "-Fc", "--no-owner", "--no-privileges", "--exclude-table-data=public.file_blobs"];
  try {
    await run(tool, [...options, "-f", `${target}.part`], { env: postgresEnv(databaseUrl) });
  } catch (error) {
    await rm(`${target}.part`, { force: true });
    throw error;
  }
  await rename(`${target}.part`, target);
  const removed = await keepNewest(dir, "weekly-", KEEP_DUMPS);
  if (removed.length > 0) console.log(`Đã bỏ bản cũ: ${removed.join(", ")}`);
  return (await stat(target)).size;
}

/** Returns how many pictures the database holds; throws when one is still missing afterwards. */
async function copyBlobs(client: Client): Promise<number> {
  const { rows } = await client.query<{ key: string; size: number }>(
    "select key, octet_length(data)::int as size from file_blobs",
  );
  const have = await listFiles(BLOB_DIR);
  const missing = rows.filter((row) => have.get(row.key.slice(BLOB_PREFIX.length)) !== row.size);
  console.log(`Ảnh trong database: ${rows.length}, cần tải: ${missing.length}`);
  for (let start = 0; start < missing.length; start += BLOB_BATCH) {
    const keys = missing.slice(start, start + BLOB_BATCH).map((row) => row.key);
    const batch = await client.query<{ key: string; data: Buffer }>(
      "select key, data from file_blobs where key = any($1)",
      [keys],
    );
    for (const blob of batch.rows) await writeWhole(path.join(BLOB_DIR, blob.key.slice(BLOB_PREFIX.length)), blob.data);
  }
  const after = await listFiles(BLOB_DIR);
  const wrong = rows.filter((row) => after.get(row.key.slice(BLOB_PREFIX.length)) !== row.size);
  if (wrong.length > 0) throw new Error(`${wrong.length} ảnh chép chưa đủ.`);
  return rows.length;
}

/** Copies new files from the server's disk. Returns how many it holds. */
async function copyServerFiles(): Promise<number> {
  const script = `$ProgressPreference='SilentlyContinue'; foreach ($f in '${SERVER_FOLDERS.join("','")}') { $r = '${SERVER_STORAGE}/' + $f; if (Test-Path $r) { Get-ChildItem $r -Recurse -File | ForEach-Object { '{0}|{1}' -f $_.Length, $_.FullName.Substring('${SERVER_STORAGE}/'.Length).Replace('\\','/') } } }`;
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  const ssh = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=20"];
  const { stdout } = await run("ssh", [...ssh, SSH_HOST, `powershell -NoProfile -EncodedCommand ${encoded}`], {
    maxBuffer: 64 * 1024 * 1024,
  });
  const remote = stdout.split(/\r?\n/).flatMap((line) => {
    const match = /^(\d+)\|([\w./-]+)$/.exec(line.trim());
    return match?.[1] && match[2] && !match[2].includes("..") ? [{ size: Number(match[1]), file: match[2] }] : [];
  });
  const root = path.join(BACKUP_DIR, "files");
  const have = await listFiles(root);
  const missing = remote.filter((item) => have.get(item.file) !== item.size);
  console.log(`File trên VPS: ${remote.length}, cần tải: ${missing.length}`);
  for (const { file, size } of missing) {
    const target = path.join(root, file);
    await mkdir(path.dirname(target), { recursive: true });
    await run("scp", [...ssh, "-q", `${SSH_HOST}:${SERVER_STORAGE}/${file}`, `${target}.part`]);
    if ((await stat(`${target}.part`)).size !== size) throw new Error(`File ${file} chép chưa đủ.`);
    await rename(`${target}.part`, target);
  }
  return remote.length;
}

async function main() {
  const databaseUrl = process.env.DB_URL;
  if (!databaseUrl) throw new Error("Thiếu DB_URL trong .env.");
  console.log(`Bắt đầu ${new Date().toLocaleString("vi-VN")}`);
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  const report = { at: "", databaseBytes: 0, fileCount: 0, ok: false, message: "" };
  try {
    report.databaseBytes = await dumpDatabase(databaseUrl);
    report.fileCount = (await copyBlobs(client)) + (await copyServerFiles());
    report.ok = true;
  } catch (error) {
    report.message = describe(error);
    process.exitCode = 1;
  }
  report.at = new Date().toISOString();
  await client.query(
    `insert into settings (key, value) values ('backup_status', $1::jsonb)
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [JSON.stringify(report)],
  );
  await client.end();
  console.log(report.ok ? `Xong: ${report.fileCount} file.` : `Lỗi: ${report.message}`);
}

main().catch((error: unknown) => {
  console.error("Không sao lưu được:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
