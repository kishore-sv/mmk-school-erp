CREATE TYPE "public"."notification_priority" AS ENUM('critical', 'high', 'normal', 'low');--> statement-breakpoint
CREATE TYPE "public"."notification_delivery_channel" AS ENUM('in_app', 'push');--> statement-breakpoint
CREATE TYPE "public"."notification_delivery_status" AS ENUM('queued', 'processing', 'sent', 'failed', 'dead', 'skipped');--> statement-breakpoint
CREATE TYPE "public"."notification_outbox_status" AS ENUM('pending', 'processing', 'completed', 'failed', 'dead');--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid,
	"tenant_id" uuid,
	"notification_type" text NOT NULL,
	"category" text NOT NULL,
	"priority" "notification_priority" DEFAULT 'normal' NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"icon_key" text DEFAULT 'bell' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"action_key" text,
	"action_params" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"source_module" text,
	"source_entity_id" uuid,
	"idempotency_key" text,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "notification_recipients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notification_id" uuid NOT NULL,
	"recipient_kind" "realtime_recipient_kind" NOT NULL,
	"recipient_id" uuid NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "notification_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notification_recipient_id" uuid NOT NULL,
	"channel" "notification_delivery_channel" NOT NULL,
	"push_token_id" uuid,
	"status" "notification_delivery_status" DEFAULT 'queued' NOT NULL,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"last_attempted_at" timestamp with time zone,
	"next_retry_at" timestamp with time zone,
	"provider_reference" text,
	"error_code" text,
	"delivered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "notification_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notification_recipient_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"priority" "notification_priority" DEFAULT 'normal' NOT NULL,
	"status" "notification_outbox_status" DEFAULT 'pending' NOT NULL,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"next_retry_at" timestamp with time zone
);--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_recipients" ADD CONSTRAINT "notification_recipients_notification_id_notifications_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notifications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_notification_recipient_id_notification_recipients_id_fk" FOREIGN KEY ("notification_recipient_id") REFERENCES "public"."notification_recipients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_push_token_id_user_device_push_tokens_id_fk" FOREIGN KEY ("push_token_id") REFERENCES "public"."user_device_push_tokens"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_outbox" ADD CONSTRAINT "notification_outbox_notification_recipient_id_notification_recipients_id_fk" FOREIGN KEY ("notification_recipient_id") REFERENCES "public"."notification_recipients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_idempotency_key" ON "notifications" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "notifications_school_created_idx" ON "notifications" USING btree ("school_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_tenant_idx" ON "notifications" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "notifications_type_idx" ON "notifications" USING btree ("notification_type");--> statement-breakpoint
CREATE INDEX "notifications_priority_idx" ON "notifications" USING btree ("priority");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_recipients_unique" ON "notification_recipients" USING btree ("notification_id","recipient_kind","recipient_id");--> statement-breakpoint
CREATE INDEX "notification_recipients_inbox_idx" ON "notification_recipients" USING btree ("recipient_kind","recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "notification_recipients_unread_idx" ON "notification_recipients" USING btree ("recipient_kind","recipient_id","read_at");--> statement-breakpoint
CREATE INDEX "notification_deliveries_recipient_idx" ON "notification_deliveries" USING btree ("notification_recipient_id","channel");--> statement-breakpoint
CREATE INDEX "notification_deliveries_status_idx" ON "notification_deliveries" USING btree ("status","next_retry_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_outbox_idempotency_key" ON "notification_outbox" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "notification_outbox_status_idx" ON "notification_outbox" USING btree ("status","priority","created_at");--> statement-breakpoint
INSERT INTO "notifications" (
	"id",
	"school_id",
	"tenant_id",
	"notification_type",
	"category",
	"priority",
	"title",
	"body",
	"icon_key",
	"metadata",
	"action_key",
	"action_params",
	"source_module",
	"created_at"
)
SELECT
	"id",
	"school_id",
	"tenant_id",
	'LEGACY_IN_APP',
	COALESCE(NULLIF(metadata->>'category', ''), 'system'),
	'normal',
	"title",
	"body",
	COALESCE(NULLIF(metadata->>'iconKey', ''), 'bell'),
	metadata,
	NULLIF(metadata->>'actionKey', ''),
	COALESCE(metadata->'actionParams', '{}'::jsonb),
	'legacy_migration',
	"created_at"
FROM "in_app_notifications";--> statement-breakpoint
INSERT INTO "notification_recipients" (
	"id",
	"notification_id",
	"recipient_kind",
	"recipient_id",
	"read_at",
	"created_at"
)
SELECT
	"id",
	"id",
	"recipient_kind",
	"recipient_id",
	"read_at",
	"created_at"
FROM "in_app_notifications";--> statement-breakpoint
ALTER TABLE "push_delivery_jobs" DROP CONSTRAINT IF EXISTS "push_delivery_jobs_notification_id_in_app_notifications_id_fk";--> statement-breakpoint
ALTER TABLE "push_delivery_jobs" ADD CONSTRAINT "push_delivery_jobs_notification_recipient_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notification_recipients"("id") ON DELETE set null ON UPDATE no action;