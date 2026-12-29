DROP INDEX "materials_source_key_uq";--> statement-breakpoint
ALTER TABLE "materials" DROP COLUMN "source_key";--> statement-breakpoint
DELETE FROM "settings" WHERE "key" IN ('pinterest_board_url', 'pinterest_sources');
