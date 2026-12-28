ALTER TYPE "public"."trend_type" ADD VALUE 'hashtag';--> statement-breakpoint
ALTER TABLE "trend_items" ADD COLUMN "description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "trend_items" ADD COLUMN "source_url" text;--> statement-breakpoint
ALTER TABLE "trend_items" ADD COLUMN "video_url" text;--> statement-breakpoint
UPDATE "trend_items" SET "video_url" = "url" WHERE "type" = 'capcut_edit';