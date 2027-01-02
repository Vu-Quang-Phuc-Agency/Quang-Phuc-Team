UPDATE "ai_messages" SET "image_keys" = ARRAY["image_key"] WHERE "image_key" IS NOT NULL AND "image_keys" IS NULL;--> statement-breakpoint
ALTER TABLE "ai_messages" DROP COLUMN "image_key";