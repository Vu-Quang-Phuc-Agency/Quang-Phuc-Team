import { z } from "zod";

export const MAX_LINKS_PER_SUBMIT = 20;
/** Links per server call; the paste box sends a longer list in several calls to show progress. */
export const LINKS_PER_CALL = 5;

export const emptySchema = z.object({});
export const idSchema = z.object({ id: z.uuid() });
export const userIdSchema = z.object({ userId: z.uuid() });
export const submitTemplatesSchema = z.object({
  links: z.array(z.string().trim().min(1).max(2000)).min(1).max(LINKS_PER_CALL),
});

export const submitForMemberSchema = submitTemplatesSchema.extend({ userId: z.uuid() });

export type SubmitStatus =
  "added" | "duplicate" | "missing_tag" | "wrong_channel" | "channel_taken" | "not_found" | "invalid_link" | "failed";

export type SubmitResult = { link: string; status: SubmitStatus; title: string | null; message: string };

export type RefreshResult = { processed: number; failed: number; remaining: number };
