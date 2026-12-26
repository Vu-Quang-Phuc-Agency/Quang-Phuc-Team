ALTER TABLE "trend_items" ADD COLUMN "cover_file_id" uuid;--> statement-breakpoint
ALTER TABLE "trend_items" ADD CONSTRAINT "trend_items_cover_file_id_files_id_fk" FOREIGN KEY ("cover_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trend_items_cover_file_idx" ON "trend_items" USING btree ("cover_file_id");