import { z } from "zod";

export const searchSchema = z.object({
  q: z.string().trim().min(1, "Hãy nhập từ khóa.").max(80, "Từ khóa tối đa 80 ký tự."),
});
