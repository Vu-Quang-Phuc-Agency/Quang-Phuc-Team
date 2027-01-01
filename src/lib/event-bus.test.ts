import { describe, expect, it } from "vitest";
import { publish, subscribe } from "./event-bus";

describe("event bus", () => {
  it("delivers to every listener until it unsubscribes", () => {
    const first: string[] = [];
    const second: string[] = [];
    const stopFirst = subscribe((message) => first.push(message));
    const stopSecond = subscribe((message) => second.push(message));
    publish("a");
    stopFirst();
    publish("b");
    stopSecond();
    publish("c");
    expect(first).toEqual(["a"]);
    expect(second).toEqual(["a", "b"]);
  });

  it("drops a listener that throws and still reaches the rest", () => {
    const received: string[] = [];
    let calls = 0;
    subscribe(() => {
      calls += 1;
      throw new Error("closed stream");
    });
    const stop = subscribe((message) => received.push(message));
    publish("a");
    publish("b");
    stop();
    expect(calls).toBe(1);
    expect(received).toEqual(["a", "b"]);
  });
});
