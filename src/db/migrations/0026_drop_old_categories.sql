DROP INDEX "articles_category_status_idx";--> statement-breakpoint
DROP INDEX "materials_category_status_published_idx";--> statement-breakpoint
DROP INDEX "articles_category_id_idx";--> statement-breakpoint
DROP INDEX "materials_category_idx";--> statement-breakpoint
CREATE INDEX "articles_category_id_idx" ON "articles" USING btree ("category_id","status");--> statement-breakpoint
CREATE INDEX "materials_category_idx" ON "materials" USING btree ("category_id","status","published_at");--> statement-breakpoint
ALTER TABLE "articles" DROP COLUMN "category";--> statement-breakpoint
ALTER TABLE "materials" DROP COLUMN "category";--> statement-breakpoint
DROP TYPE "public"."article_category";--> statement-breakpoint
DROP TYPE "public"."material_category";