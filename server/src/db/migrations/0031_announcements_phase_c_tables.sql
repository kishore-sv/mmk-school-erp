CREATE TYPE "public"."announcement_scope" AS ENUM('school', 'platform');--> statement-breakpoint
ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'announcement_attachment';--> statement-breakpoint
ALTER TABLE "announcements" ALTER COLUMN "school_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ALTER COLUMN "tenant_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "scope" "announcement_scope" DEFAULT 'school' NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "targeting" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "scheduled_publish_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "created_by_platform_admin_id" uuid;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "published_by_school_admin_id" uuid;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "published_by_platform_admin_id" uuid;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "publish_idempotency_key" text;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "notification_id" uuid;--> statement-breakpoint
UPDATE "announcements" SET "scope" = 'school' WHERE "scope" IS NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_created_by_platform_admin_id_platform_admin_users_id_fk" FOREIGN KEY ("created_by_platform_admin_id") REFERENCES "public"."platform_admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_published_by_school_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("published_by_school_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_published_by_platform_admin_id_platform_admin_users_id_fk" FOREIGN KEY ("published_by_platform_admin_id") REFERENCES "public"."platform_admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "announcements_publish_idempotency_key" ON "announcements" USING btree ("publish_idempotency_key") WHERE "publish_idempotency_key" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "announcements_scope_status_idx" ON "announcements" USING btree ("scope","status","updated_at");--> statement-breakpoint
CREATE INDEX "announcements_scheduled_publish_idx" ON "announcements" USING btree ("status","scheduled_publish_at");--> statement-breakpoint
CREATE TABLE "announcement_recipients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"announcement_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"recipient_kind" "realtime_recipient_kind" NOT NULL,
	"recipient_id" uuid NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "announcement_recipients" ADD CONSTRAINT "announcement_recipients_announcement_id_announcements_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcement_recipients" ADD CONSTRAINT "announcement_recipients_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcement_recipients" ADD CONSTRAINT "announcement_recipients_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "announcement_recipients_unique" ON "announcement_recipients" USING btree ("announcement_id","recipient_kind","recipient_id");--> statement-breakpoint
CREATE INDEX "announcement_recipients_inbox_idx" ON "announcement_recipients" USING btree ("recipient_kind","recipient_id","read_at","created_at");--> statement-breakpoint
CREATE INDEX "announcement_recipients_school_inbox_idx" ON "announcement_recipients" USING btree ("school_id","recipient_kind","recipient_id","read_at");--> statement-breakpoint
CREATE INDEX "announcement_recipients_announcement_idx" ON "announcement_recipients" USING btree ("announcement_id");--> statement-breakpoint
CREATE TABLE "announcement_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"announcement_id" uuid NOT NULL,
	"storage_upload_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "announcement_attachments" ADD CONSTRAINT "announcement_attachments_announcement_id_announcements_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcement_attachments" ADD CONSTRAINT "announcement_attachments_storage_upload_id_storage_uploads_id_fk" FOREIGN KEY ("storage_upload_id") REFERENCES "public"."storage_uploads"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcement_attachments_announcement_idx" ON "announcement_attachments" USING btree ("announcement_id") WHERE "removed_at" IS NULL;--> statement-breakpoint
ALTER TABLE "storage_uploads" ALTER COLUMN "school_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "storage_uploads" ALTER COLUMN "tenant_id" DROP NOT NULL;