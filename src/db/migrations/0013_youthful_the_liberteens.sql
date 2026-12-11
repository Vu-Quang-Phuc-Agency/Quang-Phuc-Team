CREATE TYPE "public"."feedback_category" AS ENUM('bug', 'suggestion', 'complaint', 'support', 'other');--> statement-breakpoint
CREATE TYPE "public"."feedback_status" AS ENUM('new', 'received', 'in_progress', 'resolved');--> statement-breakpoint
CREATE TYPE "public"."member_application_status" AS ENUM('PENDING_APPROVAL', 'UNDER_REVIEW', 'NEED_MORE_INFO', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TABLE "feedback_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"full_name" text NOT NULL,
	"contact" text NOT NULL,
	"title" text NOT NULL,
	"category" "feedback_category" DEFAULT 'other' NOT NULL,
	"content" text NOT NULL,
	"attachment_id" uuid,
	"status" "feedback_status" DEFAULT 'new' NOT NULL,
	"admin_note" text DEFAULT '' NOT NULL,
	"handled_by" uuid,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_submissions_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "member_application_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"from_status" "member_application_status",
	"to_status" "member_application_status" NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"user_id" uuid,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"zalo_phone" text NOT NULL,
	"zalo_name" text NOT NULL,
	"contact_email" text DEFAULT '' NOT NULL,
	"department" text NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"other_skills" text DEFAULT '' NOT NULL,
	"capcut_experience" text NOT NULL,
	"availability" text NOT NULL,
	"reason" text NOT NULL,
	"introduction" text DEFAULT '' NOT NULL,
	"status" "member_application_status" DEFAULT 'PENDING_APPROVAL' NOT NULL,
	"admin_message" text DEFAULT '' NOT NULL,
	"requested_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"internal_note" text DEFAULT '' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_applications_code_unique" UNIQUE("code"),
	CONSTRAINT "member_applications_username_unique" UNIQUE("username")
);
--> statement-breakpoint
ALTER TABLE "feedback_submissions" ADD CONSTRAINT "feedback_submissions_attachment_id_files_id_fk" FOREIGN KEY ("attachment_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_submissions" ADD CONSTRAINT "feedback_submissions_handled_by_users_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_application_events" ADD CONSTRAINT "member_application_events_application_id_member_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."member_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_application_events" ADD CONSTRAINT "member_application_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_applications" ADD CONSTRAINT "member_applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_applications" ADD CONSTRAINT "member_applications_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feedback_submissions_status_created_idx" ON "feedback_submissions" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "feedback_submissions_category_idx" ON "feedback_submissions" USING btree ("category");--> statement-breakpoint
CREATE INDEX "feedback_submissions_handled_by_idx" ON "feedback_submissions" USING btree ("handled_by");--> statement-breakpoint
CREATE INDEX "feedback_submissions_attachment_idx" ON "feedback_submissions" USING btree ("attachment_id");--> statement-breakpoint
CREATE INDEX "member_application_events_application_idx" ON "member_application_events" USING btree ("application_id","created_at");--> statement-breakpoint
CREATE INDEX "member_applications_status_created_idx" ON "member_applications" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "member_applications_username_idx" ON "member_applications" USING btree ("username");--> statement-breakpoint
CREATE INDEX "member_applications_phone_idx" ON "member_applications" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "member_applications_user_idx" ON "member_applications" USING btree ("user_id");