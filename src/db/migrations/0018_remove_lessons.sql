ALTER TABLE "learning_progress" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "levels" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "skill_attachments" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "skill_steps" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "skills" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "learning_progress" CASCADE;--> statement-breakpoint
DROP TABLE "levels" CASCADE;--> statement-breakpoint
DROP TABLE "skill_attachments" CASCADE;--> statement-breakpoint
DROP TABLE "skill_steps" CASCADE;--> statement-breakpoint
DROP TABLE "skills" CASCADE;--> statement-breakpoint
ALTER TABLE "trend_items" DROP CONSTRAINT IF EXISTS "trend_items_skill_id_skills_id_fk";
--> statement-breakpoint
ALTER TABLE "content_reports" ALTER COLUMN "target_type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."report_target_type";--> statement-breakpoint
CREATE TYPE "public"."report_target_type" AS ENUM('guide', 'material', 'article', 'other');--> statement-breakpoint
ALTER TABLE "content_reports" ALTER COLUMN "target_type" SET DATA TYPE "public"."report_target_type" USING "target_type"::"public"."report_target_type";--> statement-breakpoint
DROP INDEX "trend_items_skill_idx";--> statement-breakpoint
ALTER TABLE "trend_items" DROP COLUMN "skill_id";--> statement-breakpoint
DROP TYPE "public"."learning_status";--> statement-breakpoint
DROP TYPE "public"."skill_difficulty";--> statement-breakpoint
DROP TYPE "public"."skill_status";--> statement-breakpoint
DROP TYPE "public"."skill_video_kind";