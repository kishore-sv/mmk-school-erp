ALTER TYPE "fee_payment_provider" ADD VALUE IF NOT EXISTS 'razorpay';

CREATE TABLE IF NOT EXISTS "platform_payment_gateway_settings" (
  "provider" text PRIMARY KEY CHECK ("provider" IN ('paytm', 'razorpay')),
  "enabled" boolean NOT NULL DEFAULT true,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by_platform_admin_id" uuid REFERENCES "platform_admin_users" ("id") ON DELETE SET NULL
);

INSERT INTO "platform_payment_gateway_settings" ("provider", "enabled")
VALUES ('paytm', true), ('razorpay', true)
ON CONFLICT ("provider") DO NOTHING;

CREATE TABLE IF NOT EXISTS "payment_webhook_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools" ("id") ON DELETE CASCADE,
  "provider" text NOT NULL,
  "provider_event_id" text NOT NULL,
  "event_type" text,
  "internal_payment_id" uuid,
  "payload" jsonb,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "payment_webhook_events_provider_event_key" UNIQUE ("provider", "provider_event_id")
);

CREATE INDEX IF NOT EXISTS "payment_webhook_events_school_created_idx"
  ON "payment_webhook_events" ("school_id", "created_at" DESC);