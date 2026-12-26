import { describe, expect, it } from "vitest";
import { ingestSchema } from "./schemas";

const ID = "7720194867984370964";

describe("ingestSchema", () => {
  it("normalises one pushed template", () => {
    const parsed = ingestSchema.parse({
      source: "capcut-app",
      items: [
        {
          templateId: ID,
          title: " 2 ",
          author: "meo",
          coverUrl: "https://p16.example.com/a.webp",
          useCount: 43806,
          viewCount: 120000,
          postedAt: 1797465600,
        },
      ],
    });
    expect(parsed.items[0]).toEqual({
      templateId: ID,
      title: "2",
      author: "meo",
      coverUrl: "https://p16.example.com/a.webp",
      useCount: 43806,
      viewCount: 120000,
      postedAt: new Date(1797465600 * 1000),
    });
  });

  it("drops unsafe covers and fills missing numbers with null, never 0", () => {
    const [item] = ingestSchema.parse({
      source: "capcut-app",
      items: [{ templateId: ID, coverUrl: "javascript:alert(1)" }],
    }).items;
    expect(item).toMatchObject({ coverUrl: null, useCount: null, viewCount: null, postedAt: null, title: "" });
  });

  it("keeps each template once per batch", () => {
    const parsed = ingestSchema.parse({
      source: "capcut-app",
      items: [
        { templateId: ID, useCount: 1 },
        { templateId: ID, useCount: 2 },
      ],
    });
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]?.useCount).toBe(1);
  });

  it("rejects other sources, bad ids, negative counts and empty or oversized batches", () => {
    expect(ingestSchema.safeParse({ source: "tiktok", items: [{ templateId: ID }] }).success).toBe(false);
    expect(ingestSchema.safeParse({ source: "capcut-app", items: [{ templateId: "abc" }] }).success).toBe(false);
    expect(ingestSchema.safeParse({ source: "capcut-app", items: [{ templateId: ID, useCount: -1 }] }).success).toBe(
      false,
    );
    expect(ingestSchema.safeParse({ source: "capcut-app", items: [] }).success).toBe(false);
    const many = Array.from({ length: 101 }, (_, i) => ({ templateId: String(7720194867984370000 + i) }));
    expect(ingestSchema.safeParse({ source: "capcut-app", items: many }).success).toBe(false);
  });
});
