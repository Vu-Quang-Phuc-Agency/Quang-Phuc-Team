CREATE TYPE "public"."material_category" AS ENUM('person', 'scenery');--> statement-breakpoint
ALTER TABLE "materials" ADD COLUMN "category" "material_category" DEFAULT 'person' NOT NULL;--> statement-breakpoint
CREATE INDEX "materials_category_status_published_idx" ON "materials" USING btree ("category","status","published_at");