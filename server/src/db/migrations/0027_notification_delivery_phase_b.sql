ALTER TYPE "public"."notification_delivery_status" ADD VALUE IF NOT EXISTS 'acknowledged';--> statement-breakpoint
ALTER TABLE "notification_outbox" ADD COLUMN IF NOT EXISTS "last_error" text;--> statement-breakpoint
ALTER TABLE "notification_outbox" ADD COLUMN IF NOT EXISTS "processing_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user_device_push_tokens" ADD COLUMN IF NOT EXISTS "device_id" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_device_push_tokens_device_idx" ON "user_device_push_tokens" USING btree ("recipient_kind","recipient_id","device_id");