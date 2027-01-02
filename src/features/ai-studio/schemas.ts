import { z } from "zod";

export const AI_ASPECT_RATIO_VALUES = ["9:16", "1:1", "16:9"] as const;

const imageInputSchema = z.object({
  base64: z.string().min(16).max(6_000_000, "Ảnh mẫu quá lớn (tối đa 4 MB)."),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

export const sendChatSchema = z.object({
  conversationId: z.uuid().optional(),
  message: z
    .string()
    .trim()
    .min(1, "Hãy nhập ý tưởng hoặc yêu cầu cho trợ lý AI.")
    .max(2000, "Tin nhắn quá dài (tối đa 2.000 ký tự)."),
  /** A sample picture to copy. Kept on VPS disk and shown small in the message. */
  image: imageInputSchema.optional(),
});

export const conversationIdSchema = z.object({
  conversationId: z.uuid("Mã cuộc trò chuyện không hợp lệ."),
});

export const generateImageSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(3, "Hãy nhập mô tả ảnh (ít nhất 3 ký tự).")
    .max(2000, "Prompt quá dài (tối đa 2.000 ký tự)."),
  aspectRatio: z.enum(AI_ASPECT_RATIO_VALUES).default("9:16"),
  /** The assistant answer holding the prompt; its chat's latest sample picture is used as the reference. */
  messageId: z.uuid("Mã tin nhắn không hợp lệ."),
});

export const messageIdSchema = z.object({
  messageId: z.uuid("Mã tin nhắn không hợp lệ."),
});

export const generationIdSchema = z.object({
  id: z.uuid("Mã ảnh không hợp lệ."),
});
