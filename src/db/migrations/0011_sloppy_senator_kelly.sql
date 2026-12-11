CREATE TYPE "public"."article_category" AS ENUM('policy', 'knowledge', 'faq', 'other');--> statement-breakpoint
CREATE TYPE "public"."content_status" AS ENUM('draft', 'published', 'hidden');--> statement-breakpoint
CREATE TYPE "public"."guide_video_kind" AS ENUM('upload', 'embed');--> statement-breakpoint
CREATE TYPE "public"."material_fit_mode" AS ENUM('crop', 'fit');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('open', 'resolved');--> statement-breakpoint
CREATE TYPE "public"."report_target_type" AS ENUM('guide', 'material', 'article', 'skill', 'other');--> statement-breakpoint
CREATE TABLE "article_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"article_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "articles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"category" "article_category" DEFAULT 'knowledge' NOT NULL,
	"cover_file_id" uuid,
	"source" text DEFAULT '' NOT NULL,
	"content_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"author_id" uuid,
	"published_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "articles_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "content_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"target_type" "report_target_type" NOT NULL,
	"target_id" uuid,
	"target_title" text NOT NULL,
	"target_href" text DEFAULT '' NOT NULL,
	"message" text NOT NULL,
	"status" "report_status" DEFAULT 'open' NOT NULL,
	"resolution_note" text DEFAULT '' NOT NULL,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"thumbnail_file_id" uuid,
	"video_kind" "guide_video_kind" DEFAULT 'upload' NOT NULL,
	"video_file_id" uuid,
	"video_embed_url" text,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"author_id" uuid,
	"published_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "materials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"original_file_id" uuid NOT NULL,
	"processed_file_id" uuid NOT NULL,
	"fit_mode" "material_fit_mode" DEFAULT 'crop' NOT NULL,
	"crop_position" integer DEFAULT 50 NOT NULL,
	"original_width" integer DEFAULT 0 NOT NULL,
	"original_height" integer DEFAULT 0 NOT NULL,
	"processed_width" integer DEFAULT 1080 NOT NULL,
	"processed_height" integer DEFAULT 1920 NOT NULL,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"uploaded_by" uuid,
	"published_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "article_attachments" ADD CONSTRAINT "article_attachments_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_attachments" ADD CONSTRAINT "article_attachments_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_cover_file_id_files_id_fk" FOREIGN KEY ("cover_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_reports" ADD CONSTRAINT "content_reports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_reports" ADD CONSTRAINT "content_reports_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guides" ADD CONSTRAINT "guides_thumbnail_file_id_files_id_fk" FOREIGN KEY ("thumbnail_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guides" ADD CONSTRAINT "guides_video_file_id_files_id_fk" FOREIGN KEY ("video_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guides" ADD CONSTRAINT "guides_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materials" ADD CONSTRAINT "materials_original_file_id_files_id_fk" FOREIGN KEY ("original_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materials" ADD CONSTRAINT "materials_processed_file_id_files_id_fk" FOREIGN KEY ("processed_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materials" ADD CONSTRAINT "materials_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "article_attachments_article_idx" ON "article_attachments" USING btree ("article_id","position");--> statement-breakpoint
CREATE INDEX "article_attachments_file_idx" ON "article_attachments" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "articles_status_published_idx" ON "articles" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "articles_pinned_idx" ON "articles" USING btree ("is_pinned");--> statement-breakpoint
CREATE INDEX "articles_category_status_idx" ON "articles" USING btree ("category","status");--> statement-breakpoint
CREATE INDEX "articles_author_idx" ON "articles" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "articles_cover_file_idx" ON "articles" USING btree ("cover_file_id");--> statement-breakpoint
CREATE INDEX "articles_deleted_idx" ON "articles" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "content_reports_status_created_idx" ON "content_reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "content_reports_target_idx" ON "content_reports" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "content_reports_user_idx" ON "content_reports" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "guides_status_published_idx" ON "guides" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "guides_pinned_idx" ON "guides" USING btree ("is_pinned");--> statement-breakpoint
CREATE INDEX "guides_author_idx" ON "guides" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "guides_thumbnail_file_idx" ON "guides" USING btree ("thumbnail_file_id");--> statement-breakpoint
CREATE INDEX "guides_video_file_idx" ON "guides" USING btree ("video_file_id");--> statement-breakpoint
CREATE INDEX "guides_deleted_idx" ON "guides" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "materials_status_published_idx" ON "materials" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "materials_pinned_idx" ON "materials" USING btree ("is_pinned");--> statement-breakpoint
CREATE INDEX "materials_uploaded_by_idx" ON "materials" USING btree ("uploaded_by");--> statement-breakpoint
CREATE INDEX "materials_original_file_idx" ON "materials" USING btree ("original_file_id");--> statement-breakpoint
CREATE INDEX "materials_processed_file_idx" ON "materials" USING btree ("processed_file_id");--> statement-breakpoint
CREATE INDEX "materials_deleted_idx" ON "materials" USING btree ("deleted_at");