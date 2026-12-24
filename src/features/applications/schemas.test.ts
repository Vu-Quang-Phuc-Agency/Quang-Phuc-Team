import { describe, expect, it } from "vitest";
import { applicationFieldValue } from "./format";
import { approveApplicationSchema, createApplicationSchema } from "./schemas";

const valid = {
  fullName: "Nguyễn Văn A",
  phone: "+84 912 345 678",
  capcutId: "vana.capcut",
  capcutUid: "7234567890123456789",
  birthDate: "2003-05-21",
  region: "north",
  contactEmail: "vana@example.com",
  confirmed: true,
  agreed: true,
  website: "",
};

describe("createApplicationSchema", () => {
  it("normalizes the phone and keeps the UID as text", () => {
    const result = createApplicationSchema.parse(valid);
    expect(result.phone).toBe("0912345678");
    expect(result.capcutUid).toBe("7234567890123456789");
  });

  it("requires every creator field", () => {
    for (const field of ["fullName", "phone", "capcutId", "capcutUid", "birthDate", "region", "contactEmail"]) {
      const result = createApplicationSchema.safeParse({ ...valid, [field]: "" });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual([field]);
    }
  });

  it("requires consent and confirmation", () => {
    expect(createApplicationSchema.safeParse({ ...valid, agreed: false }).success).toBe(false);
    expect(createApplicationSchema.safeParse({ ...valid, confirmed: false }).success).toBe(false);
  });
});

describe("approveApplicationSchema", () => {
  it("needs a valid username", () => {
    const id = "0fda4f0c-2f43-4bc4-ae4e-4e9d16f2b9e5";
    expect(approveApplicationSchema.parse({ id, username: "NguyenVanA" }).username).toBe("nguyenvana");
    expect(approveApplicationSchema.safeParse({ id, username: "nguyễn văn" }).success).toBe(false);
  });
});

describe("applicationFieldValue", () => {
  it("shows readable birth date and region", () => {
    const details = createApplicationSchema.parse(valid);
    expect(applicationFieldValue("birthDate", details)).toBe("21/05/2003");
    expect(applicationFieldValue("region", details)).toBe("Miền Bắc");
  });
});
