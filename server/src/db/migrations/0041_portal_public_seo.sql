CREATE TABLE IF NOT EXISTS "school_portal_public_settings" (
	"school_id" uuid PRIMARY KEY NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
	"portal_intro" text,
	"seo" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"seo_updated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "school_portal_custom_domains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
	"hostname" text NOT NULL,
	"verification_token" text,
	"dns_record_type" text DEFAULT 'TXT' NOT NULL,
	"dns_host" text,
	"dns_value" text,
	"verification_status" text DEFAULT 'pending' NOT NULL,
	"ssl_status" text DEFAULT 'pending_manual' NOT NULL,
	"verified_at" timestamp with time zone,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "school_portal_custom_domains_hostname" ON "school_portal_custom_domains" ("hostname");