ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'announcement_footer_image';--> statement-breakpoint
CREATE TABLE "platform_announcement_footer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"body_text" text,
	"image_storage_upload_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_platform_admin_id" uuid
);--> statement-breakpoint
CREATE TABLE "school_announcement_footer" (
	"school_id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"body_text" text,
	"image_storage_upload_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_school_admin_id" uuid
);--> statement-breakpoint
ALTER TABLE "platform_announcement_footer" ADD CONSTRAINT "platform_announcement_footer_image_storage_upload_id_storage_uploads_id_fk" FOREIGN KEY ("image_storage_upload_id") REFERENCES "public"."storage_uploads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_announcement_footer" ADD CONSTRAINT "platform_announcement_footer_updated_by_platform_admin_id_platform_admin_users_id_fk" FOREIGN KEY ("updated_by_platform_admin_id") REFERENCES "public"."platform_admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_announcement_footer" ADD CONSTRAINT "school_announcement_footer_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_announcement_footer" ADD CONSTRAINT "school_announcement_footer_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_announcement_footer" ADD CONSTRAINT "school_announcement_footer_image_storage_upload_id_storage_uploads_id_fk" FOREIGN KEY ("image_storage_upload_id") REFERENCES "public"."storage_uploads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_announcement_footer" ADD CONSTRAINT "school_announcement_footer_updated_by_school_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("updated_by_school_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE set null ON UPDATE no action;