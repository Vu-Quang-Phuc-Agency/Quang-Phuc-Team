import { describe, expect, it } from "vitest";
import {
  createApplicationSchema,
  lookupApplicationSchema,
  requestInfoSchema,
  updateApplicationSchema,
} from "./schemas";

const valid = {
  username: "NguyenVanA",
  password: "matkhau123",
  confirmPassword: "matkhau123",
  fullName: "Nguyễn Văn A",
  phone: "0912345678",
  zaloPhone: "0912345678",
  zaloName: "Văn A",
  contactEmail: "vana@example.com",
  department: "Edit",
  skills: ["Cắt ghép cơ bản"],
  otherSkills: "",
  capcutExperience: "Mới bắt đầu (dưới 3 tháng)",
  availability: "Buổi tối",
  reason: "Tôi muốn học hỏi và đóng góp cho team trong thời gian tới.",
  introduction: "",
  confirmed: true,
  agreed: true,
  website: "",
};

describe("createApplicationSchema", () => {
  it("normalizes the username and accepts a valid application", () => {
    const result = createApplicationSchema.parse(valid);
    expect(result.username).toBe("nguyenvana");
    expect(result.contactEmail).toBe("vana@example.com");
  });

  it("requires matching passwords", () => {
    const result = createApplicationSchema.safeParse({ ...valid, confirmPassword: "khac12345" });
    expect(result.success).toBe(false);
  });

  it("requires consent and confirmation", () => {
    expect(createApplicationSchema.safeParse({ ...valid, agreed: false }).success).toBe(false);
    expect(createApplicationSchema.safeParse({ ...valid, confirmed: false }).success).toBe(false);
  });

  it("rejects invalid phone numbers and passwords", () => {
    expect(createApplicationSchema.safeParse({ ...valid, phone: "abc" }).success).toBe(false);
    expect(
      createApplicationSchema.safeParse({ ...valid, password: "12345678", confirmPassword: "12345678" }).success,
    ).toBe(false);
  });

  it("accepts an empty contact email", () => {
    expect(createApplicationSchema.safeParse({ ...valid, contactEmail: "" }).success).toBe(true);
  });
});

describe("lookupApplicationSchema", () => {
  it("uppercases the application code", () => {
    const result = lookupApplicationSchema.parse({ code: "hs-261211-abc234", password: "x" });
    expect(result.code).toBe("HS-261211-ABC234");
  });
});

describe("updateApplicationSchema", () => {
  it("accepts a partial update containing only requested fields", () => {
    const result = updateApplicationSchema.safeParse({
      code: "HS-261211-ABC234",
      password: "matkhau123",
      phone: "0987654321",
    });
    expect(result.success).toBe(true);
  });
});

describe("requestInfoSchema", () => {
  it("requires at least one requested field and a message", () => {
    const base = { id: "0fda4f0c-2f43-4bc4-ae4e-4e9d16f2b9e5" };
    expect(requestInfoSchema.safeParse({ ...base, requestedFields: [], message: "Bổ sung giúp mình" }).success).toBe(
      false,
    );
    expect(
      requestInfoSchema.safeParse({ ...base, requestedFields: ["phone"], message: "Bổ sung giúp mình" }).success,
    ).toBe(true);
  });
});
