ALTER TABLE "ai_generations" ADD COLUMN "message_id" uuid;--> statement-breakpoint
ALTER TABLE "ai_messages" ADD COLUMN "image_key" text;--> statement-breakpoint
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_message_id_ai_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."ai_messages"("id") ON DELETE set null ON UPDATE no action;