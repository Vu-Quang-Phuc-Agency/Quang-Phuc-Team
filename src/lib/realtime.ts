import "server-only";
import { publish } from "@/lib/event-bus";
import type { EventType } from "@/lib/realtime-events";

/** Sends an event to every open /api/events stream. Payloads carry ids only, never sensitive data. */
export async function emit(type: EventType, payload: Record<string, string> = {}): Promise<void> {
  publish(JSON.stringify({ type, payload }));
}
