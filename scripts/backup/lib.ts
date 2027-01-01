import { mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/** Shared by the weekly backup and the restore (docs/06-deploy.md §0.4). Runs on the owner's PC, never on the server. */
export const BACKUP_DIR = process.env.BACKUP_DIR?.trim() || "D:\\qpteam-backup";
export const BLOB_DIR = path.join(BACKUP_DIR, "blobs");
export const BLOB_PREFIX = "db/";

/** pg_dump takes the connection from the environment, so the password never shows up in the process list. */
export function postgresEnv(databaseUrl: string): NodeJS.ProcessEnv {
  const url = new URL(databaseUrl);
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  return {
    ...process.env,
    DB_URL: undefined,
    PGHOST: url.hostname.replace("-pooler", ""), // pg_dump needs a direct session, not Neon's pooler
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1),
    PGSSLMODE: local ? "prefer" : "require",
    PGCONNECT_TIMEOUT: "20",
  };
}

/** Sizes of all files below `root`, keyed by their path with forward slashes. */
export async function listFiles(root: string): Promise<Map<string, number>> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);
  const files = new Map<string, number>();
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.endsWith(".part")) continue;
    const full = path.join(entry.parentPath, entry.name);
    files.set(path.relative(root, full).replaceAll("\\", "/"), (await stat(full)).size);
  }
  return files;
}

/** A copy interrupted halfway must not look finished, so it gets its real name last. */
export async function writeWhole(target: string, data: Uint8Array) {
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(`${target}.part`, data);
  await rename(`${target}.part`, target);
}

/** Deletes all but the newest `keep` files named `<prefix>YYYYMMDD.dump`. Other files are never touched. */
export async function keepNewest(dir: string, prefix: string, keep: number): Promise<string[]> {
  const pattern = new RegExp(`^${prefix}\\d{8}\\.dump$`);
  const names = (await readdir(dir)).filter((name) => pattern.test(name)).sort();
  const old = names.slice(0, Math.max(0, names.length - keep));
  for (const name of old) await rm(path.join(dir, name));
  return old;
}
