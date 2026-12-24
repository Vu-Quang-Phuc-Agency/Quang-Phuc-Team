ALTER TABLE "member_applications" DROP CONSTRAINT "member_applications_username_unique";--> statement-breakpoint
ALTER TABLE "member_application_events" ALTER COLUMN "from_status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "member_application_events" ALTER COLUMN "to_status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "status" SET DEFAULT 'PENDING_APPROVAL'::text;--> statement-breakpoint
DROP TYPE "public"."member_application_status";--> statement-breakpoint
CREATE TYPE "public"."member_application_status" AS ENUM('PENDING_APPROVAL', 'UNDER_REVIEW', 'APPROVED', 'REJECTED');--> statement-breakpoint
ALTER TABLE "member_application_events" ALTER COLUMN "from_status" SET DATA TYPE "public"."member_application_status" USING "from_status"::"public"."member_application_status";--> statement-breakpoint
ALTER TABLE "member_application_events" ALTER COLUMN "to_status" SET DATA TYPE "public"."member_application_status" USING "to_status"::"public"."member_application_status";--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "status" SET DEFAULT 'PENDING_APPROVAL'::"public"."member_application_status";--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "status" SET DATA TYPE "public"."member_application_status" USING "status"::"public"."member_application_status";--> statement-breakpoint
DROP INDEX "member_applications_username_idx";--> statement-breakpoint
DROP INDEX "member_applications_phone_idx";--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "contact_email" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "capcut_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "username";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "password_hash";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "zalo_phone";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "zalo_name";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "tiktok";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "department";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "skills";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "other_skills";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "capcut_experience";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "availability";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "reason";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "introduction";--> statement-breakpoint
ALTER TABLE "member_applications" DROP COLUMN "requested_fields";