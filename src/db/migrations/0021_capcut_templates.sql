CREATE TYPE "public"."capcut_template_status" AS ENUM('ok', 'missing_tag', 'unavailable');--> statement-breakpoint
CREATE TABLE "capcut_channels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"sec_uid" text NOT NULL,
	"name" text NOT NULL,
	"avatar_url" text,
	"confirmed_at" timestamp with time zone,
	"confirmed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "capcut_channels_userId_unique" UNIQUE("user_id"),
	CONSTRAINT "capcut_channels_secUid_unique" UNIQUE("sec_uid")
);
--> statement-breakpoint
CREATE TABLE "capcut_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"channel_id" uuid NOT NULL,
	"template_id" text NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"cover_url" text,
	"usage_count" integer NOT NULL,
	"like_count" integer DEFAULT 0 NOT NULL,
	"status" "capcut_template_status" DEFAULT 'ok' NOT NULL,
	"published_at" timestamp with time zone,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sync_attempted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "capcut_templates_templateId_unique" UNIQUE("template_id")
);
--> statement-breakpoint
ALTER TABLE "capcut_channels" ADD CONSTRAINT "capcut_channels_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capcut_channels" ADD CONSTRAINT "capcut_channels_confirmed_by_users_id_fk" FOREIGN KEY ("confirmed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capcut_templates" ADD CONSTRAINT "capcut_templates_channel_id_capcut_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."capcut_channels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "capcut_channels_confirmed_by_idx" ON "capcut_channels" USING btree ("confirmed_by");--> statement-breakpoint
CREATE INDEX "capcut_templates_channel_idx" ON "capcut_templates" USING btree ("channel_id");--> statement-breakpoint
CREATE INDEX "capcut_templates_sync_attempted_idx" ON "capcut_templates" USING btree ("sync_attempted_at");