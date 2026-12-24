import { describe, expect, it } from "vitest";
import { completeProfileSchema, updateOwnProfileSchema } from "./schemas";

const AVATAR_ID = "00000000-0000-4000-8000-000000000000";

const validProfile = {
  name: "Minh Anh",
  phone: "0901234567",
  capcutId: "capcut-01",
  capcutUid: "7234567890123456789",
  birthDate: "2003-05-21",
  region: "south",
  tiktok: "https://www.tiktok.com/@minhanh",
  contactEmail: "",
  facebookUrl: "",
  avatarFileId: AVATAR_ID,
};

describe("completeProfileSchema", () => {
  it("accepts a full profile with a TikTok link or handle", () => {
    expect(completeProfileSchema.safeParse(validProfile).success).toBe(true);
    expect(completeProfileSchema.safeParse({ ...validProfile, tiktok: "@minhanh" }).success).toBe(true);
  });

  it("requires the creator fields but not an avatar or TikTok", () => {
    expect(completeProfileSchema.safeParse({ ...validProfile, avatarFileId: "" }).success).toBe(true);
    expect(completeProfileSchema.safeParse({ ...validProfile, avatarFileId: undefined }).success).toBe(true);
    expect(completeProfileSchema.safeParse({ ...validProfile, phone: "" }).success).toBe(false);
    expect(completeProfileSchema.safeParse({ ...validProfile, capcutId: "" }).success).toBe(false);
    expect(completeProfileSchema.safeParse({ ...validProfile, capcutUid: "" }).success).toBe(false);
    expect(completeProfileSchema.safeParse({ ...validProfile, birthDate: "" }).success).toBe(false);
    expect(completeProfileSchema.safeParse({ ...validProfile, region: "" }).success).toBe(false);
    expect(completeProfileSchema.safeParse({ ...validProfile, tiktok: "" }).success).toBe(true);
  });

  it("rejects a malformed avatar file ID", () => {
    expect(completeProfileSchema.safeParse({ ...validProfile, avatarFileId: "not-a-uuid" }).success).toBe(false);
  });

  it("rejects links that are not TikTok profiles", () => {
    expect(completeProfileSchema.safeParse({ ...validProfile, tiktok: "https://example.com/@minhanh" }).success).toBe(
      false,
    );
    expect(
      completeProfileSchema.safeParse({ ...validProfile, tiktok: "https://www.tiktok.com/@minhanh/video/123" }).success,
    ).toBe(false);
  });
});

describe("updateOwnProfileSchema contact fields", () => {
  it("never lets a member change their own CapCut UID", () => {
    expect(updateOwnProfileSchema.parse({ name: "Minh Anh", capcutUid: "123" })).not.toHaveProperty("capcutUid");
  });

  it("accepts empty contact fields", () => {
    const parsed = updateOwnProfileSchema.parse({
      name: "Minh Anh",
      contactEmail: "",
      facebookUrl: "",
    });
    expect(parsed.contactEmail).toBe("");
    expect(parsed.facebookUrl).toBe("");
  });

  it("accepts a valid email and Facebook URL", () => {
    const parsed = updateOwnProfileSchema.parse({
      name: "Minh Anh",
      contactEmail: "minhanh@example.com",
      facebookUrl: "https://www.facebook.com/minhanh",
    });
    expect(parsed.contactEmail).toBe("minhanh@example.com");
    expect(parsed.facebookUrl).toBe("https://www.facebook.com/minhanh");
  });

  it("rejects invalid email and Facebook URL", () => {
    expect(updateOwnProfileSchema.safeParse({ name: "Minh Anh", contactEmail: "minhanh" }).success).toBe(false);
    expect(
      updateOwnProfileSchema.safeParse({ name: "Minh Anh", facebookUrl: "https://example.com/minhanh" }).success,
    ).toBe(false);
  });
});
