CREATE TABLE IF NOT EXISTS "admission_portal_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"storage_upload_id" uuid NOT NULL,
	"category" text DEFAULT '' NOT NULL,
	"caption" text DEFAULT '' NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"media_kind" text DEFAULT 'image' NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admission_portal_facilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"image_storage_key" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admission_portal_announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"image_storage_key" text,
	"publish_at" date,
	"expires_at" date,
	"published" boolean DEFAULT false NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admission_portal_testimonials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"relationship" text DEFAULT '' NOT NULL,
	"body" text NOT NULL,
	"image_storage_key" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admission_portal_media" ADD CONSTRAINT "admission_portal_media_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_portal_media" ADD CONSTRAINT "admission_portal_media_storage_upload_id_storage_uploads_id_fk" FOREIGN KEY ("storage_upload_id") REFERENCES "public"."storage_uploads"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_portal_facilities" ADD CONSTRAINT "admission_portal_facilities_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_portal_announcements" ADD CONSTRAINT "admission_portal_announcements_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_portal_testimonials" ADD CONSTRAINT "admission_portal_testimonials_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "admission_portal_media_school_idx" ON "admission_portal_media" USING btree ("school_id", "archived_at", "sort_order");
--> statement-breakpoint
CREATE INDEX "admission_portal_facilities_school_idx" ON "admission_portal_facilities" USING btree ("school_id", "archived_at", "sort_order");
--> statement-breakpoint
CREATE INDEX "admission_portal_announcements_school_idx" ON "admission_portal_announcements" USING btree ("school_id", "archived_at", "published");
--> statement-breakpoint
CREATE INDEX "admission_portal_testimonials_school_idx" ON "admission_portal_testimonials" USING btree ("school_id", "archived_at", "sort_order");