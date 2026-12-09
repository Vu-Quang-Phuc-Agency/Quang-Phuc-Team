DROP INDEX "skills_status_idx";--> statement-breakpoint
DROP INDEX "skills_level_idx";--> statement-breakpoint
CREATE INDEX "learning_progress_skill_idx" ON "learning_progress" USING btree ("skill_id");--> statement-breakpoint
CREATE INDEX "saved_trends_trend_idx" ON "saved_trends" USING btree ("trend_id");--> statement-breakpoint
CREATE INDEX "skill_attachments_file_idx" ON "skill_attachments" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "skill_steps_media_file_idx" ON "skill_steps" USING btree ("media_file_id");--> statement-breakpoint
CREATE INDEX "skills_status_published_idx" ON "skills" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "skills_level_status_idx" ON "skills" USING btree ("level_id","status");--> statement-breakpoint
CREATE INDEX "skills_author_idx" ON "skills" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "skills_cover_file_idx" ON "skills" USING btree ("cover_file_id");--> statement-breakpoint
CREATE INDEX "skills_video_file_idx" ON "skills" USING btree ("video_file_id");--> statement-breakpoint
CREATE INDEX "trend_items_status_first_seen_idx" ON "trend_items" USING btree ("status","first_seen_at");--> statement-breakpoint
CREATE INDEX "trend_items_skill_idx" ON "trend_items" USING btree ("skill_id");--> statement-breakpoint
CREATE INDEX "trend_items_added_by_idx" ON "trend_items" USING btree ("added_by");--> statement-breakpoint
CREATE INDEX "users_image_idx" ON "users" USING btree ("image");--> statement-breakpoint
CREATE INDEX "users_status_idx" ON "users" USING btree ("status");--> statement-breakpoint
CREATE INDEX "users_last_seen_idx" ON "users" USING btree ("last_seen_at");--> statement-breakpoint
CREATE INDEX "users_deleted_idx" ON "users" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "video_tasks_status_created_idx" ON "video_tasks" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "video_tasks_trend_idx" ON "video_tasks" USING btree ("trend_id");--> statement-breakpoint
CREATE INDEX "video_tasks_assigned_by_idx" ON "video_tasks" USING btree ("assigned_by");--> statement-breakpoint
CREATE INDEX "video_tasks_reviewed_by_idx" ON "video_tasks" USING btree ("reviewed_by");