import { z } from "zod";

/** Only links inside the app: "/trends", "/guides/abc". Never another site. */
const INTERNAL_LINK = /^\/(?!\/)[\w\-./?=&#%]*$/;

/** Team announcement sent from /admin/announcements (docs/01-scope.md §12.3). */
export const announcementSchema = z.object({
  title: z.string().trim().min(1, "Hãy nhập tiêu đề.").max(120, "Tiêu đề tối đa 120 ký tự."),
  body: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự.").default(""),
  link: z
    .string()
    .trim()
    .max(200, "Đường dẫn tối đa 200 ký tự.")
    .refine((value) => value === "" || INTERNAL_LINK.test(value), {
      message: "Chỉ dùng đường dẫn trong web, bắt đầu bằng dấu /, ví dụ /trends.",
    })
    .default(""),
});

export type AnnouncementInput = z.input<typeof announcementSchema>;
