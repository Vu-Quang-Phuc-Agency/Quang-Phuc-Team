import { describe, expect, it, vi } from "vitest";
import { createPlayerDeck, MAX_LOADED_VIDEOS, trendVideoSource } from "./player-deck";

const player = () => ({ stop: vi.fn(), unload: vi.fn() });

describe("createPlayerDeck", () => {
  it("stops the previous video when another one starts", () => {
    const deck = createPlayerDeck();
    const [a, b] = [player(), player()];
    deck.take(a);
    deck.take(b);
    expect(a.stop).toHaveBeenCalledOnce();
    expect(a.unload).not.toHaveBeenCalled();
    expect(b.stop).not.toHaveBeenCalled();
  });

  it("does not stop a video that is tapped again", () => {
    const deck = createPlayerDeck();
    const a = player();
    deck.take(a);
    deck.take(a);
    expect(a.stop).not.toHaveBeenCalled();
  });

  it("keeps only the last few videos loaded", () => {
    const deck = createPlayerDeck();
    const players = Array.from({ length: MAX_LOADED_VIDEOS + 2 }, player);
    for (const item of players) deck.take(item);
    expect(players.map((item) => item.unload.mock.calls.length)).toEqual([1, 1, 0, 0, 0]);
  });

  it("counts a replayed video as recent", () => {
    const deck = createPlayerDeck(2);
    const [a, b, c] = [player(), player(), player()];
    deck.take(a);
    deck.take(b);
    deck.take(a);
    deck.take(c);
    expect(b.unload).toHaveBeenCalledOnce();
    expect(a.unload).not.toHaveBeenCalled();
  });

  it("forgets a card that left the page", () => {
    const deck = createPlayerDeck(1);
    const [a, b] = [player(), player()];
    deck.take(a);
    deck.drop(a);
    deck.take(b);
    expect(a.stop).not.toHaveBeenCalled();
    expect(a.unload).not.toHaveBeenCalled();
  });
});

describe("trendVideoSource", () => {
  it("uses a new address for a retry", () => {
    expect(trendVideoSource("abc")).toBe("/api/trends/abc/video?f=1");
    expect(trendVideoSource("abc", 36)).toBe("/api/trends/abc/video?f=1&r=10");
  });
});
