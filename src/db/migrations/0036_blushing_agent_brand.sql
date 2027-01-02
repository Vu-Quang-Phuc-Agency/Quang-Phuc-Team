ALTER TABLE "ai_messages" ADD COLUMN "image_keys" text[];--> statement-breakpoint
UPDATE "ai_messages" SET "image_keys" = ARRAY["image_key"] WHERE "image_key" IS NOT NULL;