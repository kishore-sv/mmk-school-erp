DO $$ BEGIN
  CREATE TYPE "public"."admin_email_sender_verification_status" AS ENUM ('unknown', 'verified', 'not_verified', 'pending');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE "public"."admin_composed_email_status" AS ENUM ('queued', 'processing', 'previewed', 'sent', 'delivered', 'failed', 'dead', 'bounced', 'complained');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'admin_email_attachment';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_email_senders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "display_name" text NOT NULL,
  "email_address" text NOT NULL,
  "domain" text NOT NULL,
  "reply_to" text,
  "is_default" boolean DEFAULT false NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "verification_status" "admin_email_sender_verification_status" DEFAULT 'unknown' NOT NULL,
  "created_by" uuid NOT NULL,
  "updated_by" uuid,
  "archived_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_composed_emails" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "sender_id" uuid NOT NULL,
  "from_display_name" text NOT NULL,
  "from_address" text NOT NULL,
  "to_addresses" jsonb NOT NULL,
  "cc_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "bcc_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "reply_to" text,
  "subject" text NOT NULL,
  "html_body" text NOT NULL,
  "text_body" text NOT NULL,
  "status" "admin_composed_email_status" DEFAULT 'queued' NOT NULL,
  "email_job_id" uuid,
  "resend_email_id" text,
  "created_by" uuid NOT NULL,
  "queued_at" timestamp with time zone,
  "sent_at" timestamp with time zone,
  "delivered_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_email_drafts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "sender_id" uuid,
  "to_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "cc_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "bcc_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "reply_to" text,
  "subject" text DEFAULT '' NOT NULL,
  "html_body" text DEFAULT '' NOT NULL,
  "text_body" text DEFAULT '' NOT NULL,
  "created_by" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_email_attachments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "composed_email_id" uuid,
  "draft_id" uuid,
  "storage_upload_id" uuid NOT NULL,
  "original_filename" text NOT NULL,
  "mime_type" text NOT NULL,
  "file_size" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_email_senders" ADD CONSTRAINT "admin_email_senders_created_by_platform_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."platform_admin_users"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_email_senders" ADD CONSTRAINT "admin_email_senders_updated_by_platform_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."platform_admin_users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_composed_emails" ADD CONSTRAINT "admin_composed_emails_sender_id_admin_email_senders_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."admin_email_senders"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_composed_emails" ADD CONSTRAINT "admin_composed_emails_email_job_id_email_jobs_id_fk" FOREIGN KEY ("email_job_id") REFERENCES "public"."email_jobs"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_composed_emails" ADD CONSTRAINT "admin_composed_emails_created_by_platform_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."platform_admin_users"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_email_drafts" ADD CONSTRAINT "admin_email_drafts_sender_id_admin_email_senders_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."admin_email_senders"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_email_drafts" ADD CONSTRAINT "admin_email_drafts_created_by_platform_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."platform_admin_users"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_email_attachments" ADD CONSTRAINT "admin_email_attachments_composed_email_id_admin_composed_emails_id_fk" FOREIGN KEY ("composed_email_id") REFERENCES "public"."admin_composed_emails"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_email_attachments" ADD CONSTRAINT "admin_email_attachments_draft_id_admin_email_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."admin_email_drafts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_email_attachments" ADD CONSTRAINT "admin_email_attachments_storage_upload_id_storage_uploads_id_fk" FOREIGN KEY ("storage_upload_id") REFERENCES "public"."storage_uploads"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_email_senders_active_idx" ON "admin_email_senders" USING btree ("is_active","archived_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_email_senders_email_idx" ON "admin_email_senders" USING btree ("email_address");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "admin_email_senders_email_not_archived_key" ON "admin_email_senders" ("email_address") WHERE "archived_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_composed_emails_created_at_idx" ON "admin_composed_emails" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_composed_emails_created_by_idx" ON "admin_composed_emails" USING btree ("created_by");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_composed_emails_sender_idx" ON "admin_composed_emails" USING btree ("sender_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_composed_emails_job_idx" ON "admin_composed_emails" USING btree ("email_job_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_composed_emails_status_idx" ON "admin_composed_emails" USING btree ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_email_drafts_created_by_idx" ON "admin_email_drafts" USING btree ("created_by");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_email_drafts_updated_at_idx" ON "admin_email_drafts" USING btree ("updated_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_email_attachments_composed_idx" ON "admin_email_attachments" USING btree ("composed_email_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_email_attachments_draft_idx" ON "admin_email_attachments" USING btree ("draft_id");