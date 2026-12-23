import { describe, expect, it } from "vitest";
import {
  addMemberChannelSchema,
  bulkCreateMembersSchema,
  BULK_MEMBER_LIMIT,
  createMemberSchema,
  listMembersSchema,
  removeMemberChannelSchema,
  setMemberAvatarSchema,
  updateMemberSchema,
} from "./schemas";
import { generateTempPassword } from "@/lib/temp-password";

describe("createMemberSchema", () => {
  it("accepts a valid member and normalizes the username", () => {
    const parsed = createMemberSchema.parse({ username: "  MinhAnh.01 ", name: "Minh Anh" });
    expect(parsed.username).toBe("minhanh.01");
    expect(parsed.role).toBe("member");
  });

  it("accepts and trims a CapCut ID", () => {
    const parsed = createMemberSchema.parse({ username: "minhanh", name: "Minh Anh", capcutId: "  @capcut.01  " });
    expect(parsed.capcutId).toBe("@capcut.01");
  });

  it("accepts contact email and Facebook URL", () => {
    const parsed = createMemberSchema.parse({
      username: "minhanh",
      name: "Minh Anh",
      contactEmail: " minhanh@example.com ",
      facebookUrl: " https://facebook.com/minhanh ",
    });
    expect(parsed.contactEmail).toBe("minhanh@example.com");
    expect(parsed.facebookUrl).toBe("https://facebook.com/minhanh");
  });

  it("rejects invalid contact email and non-Facebook URL", () => {
    expect(createMemberSchema.safeParse({ username: "minhanh", name: "A", contactEmail: "minhanh" }).success).toBe(
      false,
    );
    expect(
      createMemberSchema.safeParse({ username: "minhanh", name: "A", facebookUrl: "https://example.com/a" }).success,
    ).toBe(false);
  });

  it("rejects a CapCut ID with spaces", () => {
    expect(createMemberSchema.safeParse({ username: "minhanh", name: "A", capcutId: "capcut 01" }).success).toBe(false);
  });

  it("rejects usernames with spaces or accents", () => {
    expect(createMemberSchema.safeParse({ username: "minh anh", name: "A" }).success).toBe(false);
    expect(createMemberSchema.safeParse({ username: "minhánh", name: "A" }).success).toBe(false);
  });

  it("rejects short usernames but allows an omitted name", () => {
    expect(createMemberSchema.safeParse({ username: "ab", name: "A" }).success).toBe(false);
    expect(createMemberSchema.safeParse({ username: "abc" }).success).toBe(true);
    expect(createMemberSchema.safeParse({ username: "abc", name: "   " }).success).toBe(true);
  });
});

describe("bulkCreateMembersSchema", () => {
  it("accepts one to 50 rows", () => {
    expect(bulkCreateMembersSchema.safeParse({ rows: [{ username: "minhanh" }] }).success).toBe(true);
    expect(
      bulkCreateMembersSchema.safeParse({
        rows: Array.from({ length: BULK_MEMBER_LIMIT }, (_, index) => ({ username: `member${index}` })),
      }).success,
    ).toBe(true);
  });

  it("rejects an empty list or more than 50 rows", () => {
    expect(bulkCreateMembersSchema.safeParse({ rows: [] }).success).toBe(false);
    expect(
      bulkCreateMembersSchema.safeParse({
        rows: Array.from({ length: BULK_MEMBER_LIMIT + 1 }, (_, index) => ({ username: `member${index}` })),
      }).success,
    ).toBe(false);
  });
});

describe("updateMemberSchema", () => {
  it("requires a UUID id", () => {
    expect(updateMemberSchema.safeParse({ id: "not-a-uuid", name: "A" }).success).toBe(false);
  });

  it("accepts an ISO date for joinedAt and rejects other formats", () => {
    const id = "0f0b7c8e-6a57-4f0e-9f7e-3a0f4f1a2b3c";
    expect(updateMemberSchema.safeParse({ id, joinedAt: "2026-11-21" }).success).toBe(true);
    expect(updateMemberSchema.safeParse({ id, joinedAt: "21/11/2026" }).success).toBe(false);
  });
});

describe("member channel and avatar schemas", () => {
  const userId = "0f0b7c8e-6a57-4f0e-9f7e-3a0f4f1a2b3c";
  const channelId = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

  it("accepts a TikTok handle with or without @", () => {
    expect(addMemberChannelSchema.parse({ userId, username: "@minhanh" }).username).toBe("@minhanh");
    expect(addMemberChannelSchema.safeParse({ userId, username: "minhanh" }).success).toBe(true);
  });

  it("rejects channel handles with spaces", () => {
    expect(addMemberChannelSchema.safeParse({ userId, username: "minh anh" }).success).toBe(false);
  });

  it("requires UUIDs for channel removal and avatar", () => {
    expect(removeMemberChannelSchema.safeParse({ userId, channelId }).success).toBe(true);
    expect(removeMemberChannelSchema.safeParse({ userId, channelId: "x" }).success).toBe(false);
    expect(setMemberAvatarSchema.safeParse({ id: userId, fileId: channelId }).success).toBe(true);
  });
});

describe("listMembersSchema", () => {
  it("defaults to every status sorted by name", () => {
    expect(listMembersSchema.parse({})).toEqual({ filter: "all", sort: "name" });
  });

  it("accepts known filters and sort modes", () => {
    expect(listMembersSchema.safeParse({ filter: "banned", sort: "online" }).success).toBe(true);
    expect(listMembersSchema.safeParse({ filter: "all", sort: "level" }).success).toBe(false);
    expect(listMembersSchema.safeParse({ filter: "paused", sort: "name" }).success).toBe(false);
    expect(listMembersSchema.safeParse({ filter: "admin", sort: "name" }).success).toBe(false);
    expect(listMembersSchema.safeParse({ filter: "all", sort: "popular" }).success).toBe(false);
  });
});

describe("generateTempPassword", () => {
  it("produces 10 readable characters without look-alikes", () => {
    const pw = generateTempPassword();
    expect(pw).toHaveLength(10);
    expect(pw).toMatch(/^[a-zA-Z2-9]+$/);
    expect(pw).not.toMatch(/[0O1lI]/);
  });
});
