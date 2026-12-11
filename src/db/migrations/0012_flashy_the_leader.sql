ALTER TABLE "materials" ADD COLUMN "source_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "materials_source_key_uq" ON "materials" USING btree ("source_key");