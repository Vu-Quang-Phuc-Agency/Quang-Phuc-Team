ALTER TABLE "trend_items" ADD COLUMN "video_key" text;--> statement-breakpoint
ALTER TABLE "trend_items" ADD COLUMN "video_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "trend_items" ADD COLUMN "video_attempted_at" timestamp with time zone;