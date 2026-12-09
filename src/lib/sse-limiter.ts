/**
 * Bounds concurrent SSE streams. Each stream holds one Postgres connection,
 * so an unbounded number of tabs could exhaust the database connection limit.
 */
export class SseLimiter {
  private readonly perUser = new Map<string, number>();
  private total = 0;

  constructor(
    private readonly maxPerUser: number,
    private readonly maxTotal: number,
  ) {}

  /** Returns a release function, or null when the limit is reached. */
  acquire(userId: string): (() => void) | null {
    const current = this.perUser.get(userId) ?? 0;
    if (current >= this.maxPerUser || this.total >= this.maxTotal) return null;

    this.perUser.set(userId, current + 1);
    this.total += 1;

    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.total = Math.max(0, this.total - 1);
      const next = (this.perUser.get(userId) ?? 1) - 1;
      if (next <= 0) this.perUser.delete(userId);
      else this.perUser.set(userId, next);
    };
  }

  get size(): number {
    return this.total;
  }

  countFor(userId: string): number {
    return this.perUser.get(userId) ?? 0;
  }
}
