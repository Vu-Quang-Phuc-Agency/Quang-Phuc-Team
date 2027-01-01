import { isAccountActive } from "@/lib/account";
import { subscribe } from "@/lib/event-bus";
import { getSession } from "@/lib/session";
import { SseLimiter } from "@/lib/sse-limiter";

export const dynamic = "force-dynamic";

const encoder = new TextEncoder();
const PING_MS = 25_000;

const streams = new SseLimiter(10, 500);

/** Server-Sent Events stream. Each browser tab holds one stream, fed by the in-process event bus. */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  if (!isAccountActive(session.user)) {
    return Response.json({ ok: false, error: { code: "FORBIDDEN" } }, { status: 403 });
  }

  const release = streams.acquire(session.user.id);
  if (!release) {
    return Response.json(
      { ok: false, error: { code: "RATE_LIMITED" } },
      { status: 429, headers: { "Retry-After": "30" } },
    );
  }

  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let unsubscribe = () => {};
  const cleanup = () => {
    clearInterval(heartbeat);
    unsubscribe();
    release();
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // The browser went away between two events.
          cleanup();
        }
      };
      unsubscribe = subscribe((message) => send(`data: ${message}\n\n`));
      heartbeat = setInterval(() => send(": ping\n\n"), PING_MS);
      send("retry: 3000\n\n");
      request.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
    cancel: cleanup,
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
