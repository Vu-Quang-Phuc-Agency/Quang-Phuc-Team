const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

/** True when DB_URL points at a database on this machine. */
export function isLocalDatabase(): boolean {
  const raw = process.env.DB_URL;
  if (!raw) return false;
  try {
    const url = new URL(raw.replace(/^postgres:\/\//, "postgresql://"));
    return LOCAL_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function allowRemoteE2e(): boolean {
  return process.env.E2E_ALLOW_REMOTE === "1";
}

/** Refuse to touch a shared/remote database unless the operator explicitly opted in. */
export function assertSafeE2eDatabase(): void {
  if (isLocalDatabase()) return;
  if (allowRemoteE2e()) {
    console.warn("⚠️  E2E_ALLOW_REMOTE=1: seeding/cleaning test accounts on a REMOTE database.");
    return;
  }
  throw new Error(
    "E2E đang trỏ tới database không phải localhost. " +
      "Hãy dùng database local, hoặc đặt E2E_ALLOW_REMOTE=1 nếu thật sự muốn chạy trên DB remote.",
  );
}

/** Cleanup never deletes remote data by accident; it skips instead of throwing. */
export function skipUnsafeE2eCleanup(): boolean {
  if (isLocalDatabase() || allowRemoteE2e()) return false;
  console.warn("⚠️  Bỏ qua e2e:clean vì DB_URL không phải localhost (đặt E2E_ALLOW_REMOTE=1 để bỏ qua cảnh báo).");
  return true;
}
