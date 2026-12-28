DELETE FROM "trend_items" WHERE "type" = 'hashtag' OR "source" = 'gemini';--> statement-breakpoint
ALTER TABLE "trend_items" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."trend_type";--> statement-breakpoint
CREATE TYPE "public"."trend_type" AS ENUM('capcut_edit', 'sound');--> statement-breakpoint
ALTER TABLE "trend_items" ALTER COLUMN "type" SET DATA TYPE "public"."trend_type" USING "type"::"public"."trend_type";--> statement-breakpoint
ALTER TABLE "trend_items" DROP COLUMN "description";--> statement-breakpoint
ALTER TABLE "trend_items" DROP COLUMN "source_url";