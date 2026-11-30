ALTER TABLE "push_delivery_jobs" ADD COLUMN IF NOT EXISTS "priority" "notification_priority" DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE "push_delivery_jobs" ADD COLUMN IF NOT EXISTS "provider_message_id" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "push_delivery_jobs_status_priority_idx" ON "push_delivery_jobs" USING btree ("status","priority","updated_at");