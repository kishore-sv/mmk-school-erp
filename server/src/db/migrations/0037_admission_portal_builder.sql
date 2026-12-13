ALTER TYPE "storage_upload_purpose" ADD VALUE IF NOT EXISTS 'admission_portal_asset';
--> statement-breakpoint
ALTER TABLE "admission_portal_site" ADD COLUMN IF NOT EXISTS "draft_settings" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "admission_portal_site" ADD COLUMN IF NOT EXISTS "published_settings" jsonb;
--> statement-breakpoint
ALTER TABLE "admission_portal_site" ADD COLUMN IF NOT EXISTS "draft_updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "admission_portal_site" ADD COLUMN IF NOT EXISTS "publication_version" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "admission_cycles" ADD COLUMN IF NOT EXISTS "default_correction_deadline_days" integer;
--> statement-breakpoint
ALTER TABLE "admission_portal_custom_domains" ADD COLUMN IF NOT EXISTS "verification_token" text;
--> statement-breakpoint
ALTER TABLE "admission_portal_custom_domains" ADD COLUMN IF NOT EXISTS "dns_record_type" text DEFAULT 'TXT' NOT NULL;
--> statement-breakpoint
ALTER TABLE "admission_portal_custom_domains" ADD COLUMN IF NOT EXISTS "dns_host" text;
--> statement-breakpoint
ALTER TABLE "admission_portal_custom_domains" ADD COLUMN IF NOT EXISTS "dns_value" text;
--> statement-breakpoint
ALTER TABLE "admission_portal_custom_domains" ADD COLUMN IF NOT EXISTS "verification_status" text DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE "admission_portal_custom_domains" ADD COLUMN IF NOT EXISTS "ssl_status" text DEFAULT 'pending_manual' NOT NULL;
--> statement-breakpoint
CREATE TABLE "admission_portal_publication_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"publication_version" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"published_by_admin_id" uuid NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admission_portal_publication_history" ADD CONSTRAINT "admission_portal_publication_history_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_portal_publication_history" ADD CONSTRAINT "admission_portal_publication_history_published_by_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("published_by_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "admission_portal_publication_history_school_idx" ON "admission_portal_publication_history" USING btree ("school_id", "published_at");