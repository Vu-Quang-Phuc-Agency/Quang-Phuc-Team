CREATE TABLE "service_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"purpose" text DEFAULT '' NOT NULL,
	"expires_at" date,
	"renew_url" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "service_records" ("name", "purpose", "renew_url", "note") VALUES ('VPS vpssieutoc', 'Máy chủ chạy web, chứa video', 'https://vpssieutoc.vn', 'Hết hạn mà không gia hạn thì web ngừng và có thể mất dữ liệu trên máy chủ.');
