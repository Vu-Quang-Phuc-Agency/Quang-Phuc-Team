type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterMs: number };

/** Fixed-window in-memory limiter. Good enough for a single-instance team app. */
export function consumeRateLimit(key: string, max: number, windowMs: number, now = Date.now()): RateLimitResult {
  if (buckets.size > MAX_BUCKETS) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  if (existing.count >= max) return { allowed: false, retryAfterMs: existing.resetAt - now };
  existing.count += 1;
  return { allowed: true };
}

/** Test helper only. */
export function resetRateLimits() {
  buckets.clear();
}
