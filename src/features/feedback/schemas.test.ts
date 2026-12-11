import { describe, expect, it } from "vitest";
import { createFeedbackSchema, updateFeedbackStatusSchema } from "./schemas";

const valid = {
  fullName: "Nguyễn Văn A",
  contact: "vana@example.com",
  title: "Không tải được video hướng dẫn",
  category: "bug" as const,
  content: "Tôi bấm tải video nhưng trang báo lỗi và không có tệp nào được tải về.",
  website: "",
};

describe("createFeedbackSchema", () => {
  it("accepts a valid submission", () => {
    expect(createFeedbackSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects content that is too short", () => {
    const result = createFeedbackSchema.safeParse({ ...valid, content: "Lỗi" });
    expect(result.success).toBe(false);
  });

  it("rejects a filled honeypot", () => {
    const result = createFeedbackSchema.safeParse({ ...valid, website: "https://spam.example" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["_"]);
    }
  });

  it("accepts an optional attachment UUID", () => {
    const result = createFeedbackSchema.safeParse({
      ...valid,
      attachmentId: "0fda4f0c-2f43-4bc4-ae4e-4e9d16f2b9e5",
    });
    expect(result.success).toBe(true);
  });
});

describe("updateFeedbackStatusSchema", () => {
  it("defaults the admin note to an empty string", () => {
    const result = updateFeedbackStatusSchema.parse({
      id: "0fda4f0c-2f43-4bc4-ae4e-4e9d16f2b9e5",
      status: "received",
    });
    expect(result.adminNote).toBe("");
  });
});
