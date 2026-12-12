ALTER TABLE "member_applications" ALTER COLUMN "department" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "capcut_experience" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "availability" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "reason" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "member_applications" ADD COLUMN "capcut_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "member_applications" ADD COLUMN "tiktok" text DEFAULT '' NOT NULL;