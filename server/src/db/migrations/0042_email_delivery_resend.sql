ALTER TYPE "public"."email_job_status" ADD VALUE IF NOT EXISTS 'delivered';--> statement-breakpoint
ALTER TYPE "public"."email_job_status" ADD VALUE IF NOT EXISTS 'bounced';--> statement-breakpoint
ALTER TYPE "public"."email_job_status" ADD VALUE IF NOT EXISTS 'complained';--> statement-breakpoint
ALTER TABLE "email_jobs" ADD COLUMN IF NOT EXISTS "provider" text;--> statement-breakpoint
ALTER TABLE "email_jobs" ADD COLUMN IF NOT EXISTS "provider_message_id" text;--> statement-breakpoint
ALTER TABLE "email_jobs" ADD COLUMN IF NOT EXISTS "sender" text;--> statement-breakpoint
ALTER TABLE "email_jobs" ADD COLUMN IF NOT EXISTS "sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "email_jobs" ADD COLUMN IF NOT EXISTS "delivered_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_jobs_provider_message_id_idx" ON "email_jobs" USING btree ("provider_message_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "email_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"event_id" text NOT NULL,
	"event_type" text NOT NULL,
	"provider_message_id" text,
	"email_job_id" uuid,
	"process_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "email_webhook_events" ADD CONSTRAINT "email_webhook_events_email_job_id_email_jobs_id_fk" FOREIGN KEY ("email_job_id") REFERENCES "public"."email_jobs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "email_webhook_events_provider_event_id" ON "email_webhook_events" USING btree ("provider","event_id");