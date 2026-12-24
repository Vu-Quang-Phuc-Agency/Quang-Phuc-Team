CREATE TYPE "public"."creator_region" AS ENUM('north', 'central', 'south');--> statement-breakpoint
ALTER TABLE "member_applications" ADD COLUMN "capcut_uid" text NOT NULL;--> statement-breakpoint
ALTER TABLE "member_applications" ADD COLUMN "birth_date" date NOT NULL;--> statement-breakpoint
ALTER TABLE "member_applications" ADD COLUMN "region" "creator_region" NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "capcut_uid" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "birth_date" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "region" "creator_region";--> statement-breakpoint
CREATE UNIQUE INDEX "member_applications_open_phone_idx" ON "member_applications" USING btree ("phone") WHERE "member_applications"."status" in ('PENDING_APPROVAL', 'UNDER_REVIEW');--> statement-breakpoint
CREATE UNIQUE INDEX "member_applications_open_capcut_uid_idx" ON "member_applications" USING btree ("capcut_uid") WHERE "member_applications"."status" in ('PENDING_APPROVAL', 'UNDER_REVIEW');--> statement-breakpoint
CREATE UNIQUE INDEX "users_capcut_uid_idx" ON "users" USING btree ("capcut_uid");