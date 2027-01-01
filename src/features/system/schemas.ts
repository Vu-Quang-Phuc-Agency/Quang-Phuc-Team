import { z } from "zod";

const isCalendarDay = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** A service the admin tracks by hand. An empty date means "not entered yet". */
export const serviceRecordSchema = z.object({
  name: z.string().trim().min(1, "Hãy nhập tên dịch vụ.").max(80, "Tên tối đa 80 ký tự."),
  purpose: z.string().trim().max(200, "Tối đa 200 ký tự."),
  expiresAt: z
    .string()
    .trim()
    .refine((value) => value === "" || (/^\d{4}-\d{2}-\d{2}$/.test(value) && isCalendarDay(value)), {
      message: "Ngày chưa hợp lệ.",
    }),
  renewUrl: z
    .string()
    .trim()
    .max(300, "Link tối đa 300 ký tự.")
    .refine((value) => value === "" || /^https?:\/\/\S+$/i.test(value), {
      message: "Link phải bắt đầu bằng https://",
    }),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự."),
});

export type ServiceRecordInput = z.infer<typeof serviceRecordSchema>;

export const backupStatusSchema = z.object({
  at: z.iso.datetime(),
  databaseBytes: z.number().nonnegative(),
  fileCount: z.number().int().nonnegative(),
  ok: z.boolean(),
  message: z.string().default(""),
});
