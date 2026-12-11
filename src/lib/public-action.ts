import "server-only";
import type { z } from "zod";
import { AppError, fail, ok, type Result } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";

type RateLimitConfig = { scope: string; max: number; windowMs: number };

type PublicActionConfig<S extends z.ZodType, T> = {
  schema: S;
  rateLimit?: RateLimitConfig;
  handler: (input: z.output<S>, ctx: { ip: string }) => Promise<T>;
};

function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  return fields;
}

/**
 * Wrapper for unauthenticated Server Actions. Rate limits by IP, validates with Zod,
 * never leaks raw errors, and returns the standard Result<T> shape.
 */
export function publicAction<S extends z.ZodType, T>(config: PublicActionConfig<S, T>) {
  return async (input: z.input<S>): Promise<Result<T>> => {
    try {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) return fail("VALIDATION_ERROR", undefined, zodFieldErrors(parsed.error));

      const ip = await getClientIp();
      if (config.rateLimit) {
        const limited = consumeRateLimit(
          `${config.rateLimit.scope}:${ip}`,
          config.rateLimit.max,
          config.rateLimit.windowMs,
        );
        if (!limited.allowed) {
          const minutes = Math.max(1, Math.ceil(limited.retryAfterMs / 60_000));
          return fail("RATE_LIMITED", `Bạn gửi quá nhiều yêu cầu. Hãy thử lại sau khoảng ${minutes} phút.`);
        }
      }

      return ok(await config.handler(parsed.data, { ip }));
    } catch (error) {
      if (error instanceof AppError) return fail(error.code, error.message, error.fields);
      console.error("[public-action] unexpected error", error);
      return fail("INTERNAL_ERROR", "Không gửi được yêu cầu. Hãy thử lại sau.");
    }
  };
}
