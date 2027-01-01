/**
 * In-process publish/subscribe for realtime events. The web runs as one Node process
 * (docs/04-architecture.md §3.3), so events never need a database connection.
 */
type Listener = (message: string) => void;

// Next.js can load this module more than once (pages, actions and route handlers are separate bundles).
const globalForBus = globalThis as unknown as { eventListeners?: Set<Listener> };
const listeners = (globalForBus.eventListeners ??= new Set<Listener>());

/** Returns the function that stops listening. */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** One broken listener must not keep the event from the others. */
export function publish(message: string): void {
  for (const listener of [...listeners]) {
    try {
      listener(message);
    } catch {
      listeners.delete(listener);
    }
  }
}
