-- "Đang xem xét" is removed (docs/01-scope.md §9.3): applications go PENDING_APPROVAL → APPROVED | REJECTED.
DROP INDEX "member_applications_open_phone_idx";--> statement-breakpoint
DROP INDEX "member_applications_open_capcut_uid_idx";--> statement-breakpoint
UPDATE "member_applications" SET "status" = 'PENDING_APPROVAL' WHERE "status" = 'UNDER_REVIEW';--> statement-breakpoint
DELETE FROM "member_application_events" WHERE "to_status" = 'UNDER_REVIEW';--> statement-breakpoint
UPDATE "member_application_events" SET "from_status" = 'PENDING_APPROVAL' WHERE "from_status" = 'UNDER_REVIEW';--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "member_application_events" ALTER COLUMN "from_status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "member_application_events" ALTER COLUMN "to_status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."member_application_status";--> statement-breakpoint
CREATE TYPE "public"."member_application_status" AS ENUM('PENDING_APPROVAL', 'APPROVED', 'REJECTED');--> statement-breakpoint
ALTER TABLE "member_application_events" ALTER COLUMN "from_status" SET DATA TYPE "public"."member_application_status" USING "from_status"::"public"."member_application_status";--> statement-breakpoint
ALTER TABLE "member_application_events" ALTER COLUMN "to_status" SET DATA TYPE "public"."member_application_status" USING "to_status"::"public"."member_application_status";--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "status" SET DATA TYPE "public"."member_application_status" USING "status"::"public"."member_application_status";--> statement-breakpoint
ALTER TABLE "member_applications" ALTER COLUMN "status" SET DEFAULT 'PENDING_APPROVAL'::"public"."member_application_status";--> statement-breakpoint
CREATE UNIQUE INDEX "member_applications_open_phone_idx" ON "member_applications" USING btree ("phone") WHERE "member_applications"."status" = 'PENDING_APPROVAL';--> statement-breakpoint
CREATE UNIQUE INDEX "member_applications_open_capcut_uid_idx" ON "member_applications" USING btree ("capcut_uid") WHERE "member_applications"."status" = 'PENDING_APPROVAL';
