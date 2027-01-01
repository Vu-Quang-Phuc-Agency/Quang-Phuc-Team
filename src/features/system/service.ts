import "server-only";
import { execFile } from "node:child_process";
import { readdir, stat, statfs } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { files, serviceRecords, settings } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { dayKeyInVietnam } from "@/lib/format";
import { getAiSettings, getInstagramSessionId, SETTING_KEYS } from "@/lib/settings";
import { backupState, daysUntil, expiryLevel, usageLevel, type Level } from "./levels";
import { backupStatusSchema, type ServiceRecordInput } from "./schemas";

const GB = 1024 ** 3;
const HOUR_MS = 3_600_000;
const FETCH_TIMEOUT_MS = 8_000;
/** Neon Free plan limits (https://neon.com/docs/introduction/plans). */
const NEON_DATABASE_LIMIT = GB;
const NEON_TRANSFER_LIMIT = 5 * GB;

const STORAGE_ROOT = path.join(process.cwd(), "storage");

/** Slow or rate-limited sources are remembered in memory. Failures are retried after a minute. */
const remembered = new Map<string, { value: unknown; until: number }>();
async function remember<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T | null> {
  const hit = remembered.get(key);
  if (hit && hit.until > Date.now()) return hit.value as T | null;
  let value: T | null = null;
  try {
    value = await load();
  } catch (error) {
    console.error(`[system] ${key} unavailable:`, error instanceof Error ? error.message : "unknown error");
  }
  remembered.set(key, { value, until: Date.now() + (value === null ? 60_000 : ttlMs) });
  return value;
}

async function fetchJson(url: string, headers?: HeadersInit): Promise<unknown> {
  const response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const rdapSchema = z.object({
  status: z.array(z.string()).default([]),
  events: z.array(z.object({ eventAction: z.string(), eventDate: z.string() })),
});

/** Public registry record of the site's own domain. `onHold` means the registry stopped resolving it. */
function readDomain(domain: string) {
  return remember("domain", 6 * HOUR_MS, async () => {
    const record = rdapSchema.parse(await fetchJson(`https://rdap.verisign.com/com/v1/domain/${domain}`));
    const expiration = record.events.find((event) => event.eventAction === "expiration");
    if (!expiration) throw new Error("no expiration event");
    return {
      expiresOn: dayKeyInVietnam(expiration.eventDate),
      onHold: record.status.some((status) => status.includes("hold")),
    };
  });
}

/** Days left on the Windows evaluation licence. Null off Windows or when it never expires. */
function readWindowsExpiry() {
  if (process.platform !== "win32") return Promise.resolve(null);
  return remember("windows licence", 6 * HOUR_MS, async () => {
    const { stdout } = await promisify(execFile)(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "(Get-CimInstance SoftwareLicensingProduct -Filter 'PartialProductKey IS NOT NULL' | Where-Object { $_.Name -like 'Windows*' } | Select-Object -First 1).GracePeriodRemaining",
      ],
      { timeout: 20_000, windowsHide: true },
    );
    const minutes = Number.parseInt(stdout.trim(), 10);
    if (!Number.isFinite(minutes)) throw new Error("unexpected licence output");
    return { expiresOn: minutes > 0 ? dayKeyInVietnam(new Date(Date.now() + minutes * 60_000)) : null };
  });
}

const neonProjectSchema = z.object({ project: z.object({ data_transfer_bytes: z.number() }) });

/** This billing period's network transfer. Null when no API key is set or Neon does not answer. */
function readNeonTransfer() {
  const { NEON_API_KEY: key, NEON_PROJECT_ID: project } = env;
  if (!key || !project) return Promise.resolve(null);
  return remember("neon transfer", HOUR_MS / 4, async () => {
    const body = await fetchJson(`https://console.neon.tech/api/v2/projects/${encodeURIComponent(project)}`, {
      Authorization: `Bearer ${key}`,
    });
    return neonProjectSchema.parse(body).project.data_transfer_bytes;
  });
}

async function folderUsage(folder: string): Promise<{ count: number; bytes: number }> {
  const root = path.join(STORAGE_ROOT, folder);
  const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);
  const sizes = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map((entry) =>
        stat(path.join(entry.parentPath, entry.name)).then(
          (info) => info.size,
          () => 0,
        ),
      ),
  );
  return { count: sizes.length, bytes: sizes.reduce((sum, size) => sum + size, 0) };
}

async function readUploads() {
  // A literal, not a bound parameter: GROUP BY must see the very same expression.
  const inDatabase = sql<boolean>`${files.storageKey} like 'db/%'`;
  const rows = await db
    .select({
      kind: files.kind,
      inDatabase,
      count: sql<number>`count(*)::int`,
      bytes: sql<number>`coalesce(sum(${files.sizeBytes}), 0)::float8`,
    })
    .from(files)
    .groupBy(files.kind, inDatabase);
  const pick = (kind: (typeof rows)[number]["kind"], stored: boolean) => {
    const row = rows.find((item) => item.kind === kind && item.inDatabase === stored);
    return { count: row?.count ?? 0, bytes: row?.bytes ?? 0 };
  };
  return {
    imagesInDb: pick("image", true),
    imagesOnDisk: pick("image", false),
    video: pick("video", false),
    document: pick("document", false),
  };
}

async function readDatabaseBytes(): Promise<number> {
  const result = await db.execute<{ bytes: number }>(sql`select pg_database_size(current_database())::float8 as bytes`);
  return Number(result.rows[0]?.bytes ?? 0);
}

async function readBackup() {
  const [row] = await db.select().from(settings).where(eq(settings.key, SETTING_KEYS.backupStatus)).limit(1);
  const parsed = backupStatusSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : null;
}

export type StoredData = {
  label: string;
  place: string;
  count: number | null;
  bytes: number;
  backup: "yes" | "old" | "no" | "skip";
};
export type Capacity = { label: string; used: number | null; limit: number; level: Level; hint: string };
export type TrackedService = {
  /** Null for entries the server reads by itself. */
  id: string | null;
  name: string;
  purpose: string;
  expiresAt: string | null;
  daysLeft: number | null;
  level: Level;
  status: string;
  renewUrl: string;
  note: string;
};

function expiryStatus(daysLeft: number | null, missing: string): string {
  if (daysLeft === null) return missing;
  if (daysLeft < 0) return `Đã hết hạn ${-daysLeft} ngày`;
  return daysLeft === 0 ? "Hết hạn hôm nay" : `Còn ${daysLeft} ngày`;
}

export async function getSystemOverview() {
  const domain = new URL(env.BETTER_AUTH_URL).hostname;
  const [uploads, databaseBytes, trend, aiImages, disk, transfer, registry, windows, backup, records, ai, instagram] =
    await Promise.all([
      readUploads(),
      readDatabaseBytes(),
      folderUsage("trend"),
      folderUsage("ai-images"),
      statfs(STORAGE_ROOT).catch(() => null),
      readNeonTransfer(),
      domain.endsWith(".com") ? readDomain(domain) : Promise.resolve(null),
      readWindowsExpiry(),
      readBackup(),
      db.select().from(serviceRecords).orderBy(asc(serviceRecords.expiresAt), asc(serviceRecords.name)),
      getAiSettings(),
      getInstagramSessionId(),
    ]);

  const today = dayKeyInVietnam(new Date());
  const copied = backupState(backup, Date.now());
  const data: StoredData[] = [
    {
      label: "Chữ, thành viên, cài đặt",
      place: "Neon (database)",
      count: null,
      bytes: Math.max(0, databaseBytes - uploads.imagesInDb.bytes),
      backup: copied,
    },
    { label: "Ảnh kho tư liệu, bài viết, đại diện", place: "Neon (database)", ...uploads.imagesInDb, backup: copied },
    { label: "Ảnh lưu ngoài database", place: "Ổ đĩa VPS", ...uploads.imagesOnDisk, backup: copied },
    { label: "Video hướng dẫn, bài viết", place: "Ổ đĩa VPS", ...uploads.video, backup: copied },
    { label: "Tài liệu", place: "Ổ đĩa VPS", ...uploads.document, backup: copied },
    { label: "Video trend", place: "Ổ đĩa VPS", ...trend, backup: "skip" },
    { label: "Ảnh AI", place: "Ổ đĩa VPS", ...aiImages, backup: "skip" },
  ];

  const diskLimit = disk ? disk.blocks * disk.bsize : 0;
  const diskUsed = disk ? diskLimit - disk.bavail * disk.bsize : null;
  const memoryLimit = os.totalmem();
  const memoryUsed = memoryLimit - os.freemem();
  const capacity: Capacity[] = [
    {
      label: "Database Neon",
      used: databaseBytes,
      limit: NEON_DATABASE_LIMIT,
      level: usageLevel(databaseBytes, NEON_DATABASE_LIMIT),
      hint: "Đầy thì web không lưu thêm được gì.",
    },
    {
      label: "Lưu lượng Neon tháng này",
      used: transfer,
      limit: NEON_TRANSFER_LIMIT,
      level: usageLevel(transfer, NEON_TRANSFER_LIMIT),
      hint: env.NEON_API_KEY
        ? "Hết thì web ngừng tới kỳ sau."
        : "Cần khóa API của Neon để đọc số này. Hết thì web ngừng tới kỳ sau.",
    },
    {
      label: "Ổ đĩa VPS",
      used: diskUsed,
      limit: diskLimit,
      level: usageLevel(diskUsed, diskLimit),
      hint: "Chứa Windows, web và video.",
    },
    {
      label: "RAM VPS",
      used: memoryUsed,
      limit: memoryLimit,
      level: usageLevel(memoryUsed, memoryLimit),
      hint: "Số tại thời điểm mở trang.",
    },
  ];

  const automatic = (entry: {
    name: string;
    purpose: string;
    expiresAt: string | null;
    missing: string;
    renewUrl: string;
    note: string;
  }): TrackedService => {
    const daysLeft = entry.expiresAt ? daysUntil(entry.expiresAt, today) : null;
    return {
      id: null,
      name: entry.name,
      purpose: entry.purpose,
      expiresAt: entry.expiresAt,
      daysLeft,
      level: expiryLevel(daysLeft),
      status: expiryStatus(daysLeft, entry.missing),
      renewUrl: entry.renewUrl,
      note: entry.note,
    };
  };
  const configured = (name: string, purpose: string, ready: boolean, note: string): TrackedService => ({
    id: null,
    name,
    purpose,
    expiresAt: null,
    daysLeft: null,
    level: ready ? "ok" : "unknown",
    status: ready ? "Đã cấu hình" : "Chưa cấu hình",
    renewUrl: "",
    note,
  });

  const domainEntry = automatic({
    name: `Tên miền ${domain}`,
    purpose: "Địa chỉ của web",
    expiresAt: registry?.expiresOn ?? null,
    missing: "Không lấy được",
    renewUrl: domain.endsWith("vuquangphuc.com") ? "https://www.onamae.com" : "",
    note: "Ngày lấy tự động từ cơ quan quản lý tên miền.",
  });
  const services: TrackedService[] = [
    registry?.onHold ? { ...domainEntry, level: "danger", status: "Đang bị khóa" } : domainEntry,
    automatic({
      name: "Windows trên VPS",
      purpose: "Hệ điều hành chạy web (bản dùng thử)",
      expiresAt: windows?.expiresOn ?? null,
      missing: windows ? "Không hết hạn" : "Không lấy được",
      renewUrl: "",
      note: "Hết hạn thì máy chủ tự tắt định kỳ. Cần mua bản quyền hoặc đổi VPS trước ngày này.",
    }),
    ...records.map((record): TrackedService => {
      const daysLeft = record.expiresAt ? daysUntil(record.expiresAt, today) : null;
      return {
        id: record.id,
        name: record.name,
        purpose: record.purpose,
        expiresAt: record.expiresAt,
        daysLeft,
        // A hand-tracked service without a date cannot warn anyone, so it needs attention.
        level: daysLeft === null ? "warning" : expiryLevel(daysLeft),
        status: expiryStatus(daysLeft, "Chưa nhập ngày"),
        renewUrl: record.renewUrl,
        note: record.note,
      };
    }),
    {
      ...configured("Neon", "Database của web", true, "Gói Free không có ngày hết hạn, hạn mức tính lại mỗi tháng."),
      status: "Không hết hạn",
      renewUrl: "https://console.neon.tech",
    },
    {
      ...configured("Cloudflare", "DNS, HTTPS và chặn tấn công", true, "Gói Free không có ngày hết hạn."),
      status: "Không hết hạn",
      renewUrl: "https://dash.cloudflare.com",
    },
    configured(
      "Khóa Trợ lý AI (chat)",
      "Chat viết prompt",
      Boolean(ai.groqApiKey || ai.geminiApiKey || ai.openrouterApiKey),
      "Nhập trong Cài đặt.",
    ),
    configured(
      "Khóa Cloudflare AI (ảnh)",
      "Tạo ảnh AI",
      Boolean(ai.cfAccountId && ai.cfApiToken),
      "Nhập trong Cài đặt.",
    ),
    configured(
      "Cookie Instagram",
      "Tải ảnh, video Instagram ổn định hơn",
      Boolean(instagram),
      "Không có ngày hết hạn cố định. Tải Instagram lỗi nhiều thì thay cookie mới.",
    ),
  ];

  // Categories with no files would only add noise.
  return {
    data: data.filter((item) => item.count !== 0),
    capacity,
    services,
    backup,
    checkedAt: new Date().toISOString(),
  };
}

const toRow = (input: ServiceRecordInput) => ({ ...input, expiresAt: input.expiresAt || null });

export async function createServiceRecord(actor: SessionUser, input: ServiceRecordInput) {
  const [row] = await db.insert(serviceRecords).values(toRow(input)).returning({ id: serviceRecords.id });
  if (!row) throw new AppError("INTERNAL_ERROR");
  await writeAudit({
    actorId: actor.id,
    action: "service.created",
    targetType: "service",
    targetId: row.id,
    meta: { name: input.name, expiresAt: input.expiresAt },
  });
  return row;
}

export async function updateServiceRecord(actor: SessionUser, id: string, input: ServiceRecordInput) {
  const [row] = await db
    .update(serviceRecords)
    .set(toRow(input))
    .where(eq(serviceRecords.id, id))
    .returning({ id: serviceRecords.id });
  if (!row) throw new AppError("NOT_FOUND");
  await writeAudit({
    actorId: actor.id,
    action: "service.updated",
    targetType: "service",
    targetId: id,
    meta: { name: input.name, expiresAt: input.expiresAt },
  });
  return row;
}

export async function deleteServiceRecord(actor: SessionUser, id: string) {
  const [row] = await db
    .delete(serviceRecords)
    .where(eq(serviceRecords.id, id))
    .returning({ id: serviceRecords.id, name: serviceRecords.name });
  if (!row) throw new AppError("NOT_FOUND");
  await writeAudit({
    actorId: actor.id,
    action: "service.deleted",
    targetType: "service",
    targetId: id,
    meta: { name: row.name },
  });
  return { id };
}
