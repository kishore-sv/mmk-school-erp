ALTER TABLE "schools" ADD COLUMN IF NOT EXISTS "features_revision" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN IF NOT EXISTS "features_updated_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "product_features" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" text NOT NULL,
	"parent_feature_id" uuid,
	"is_core" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"depends_on_keys" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "product_features_key_key" ON "product_features" USING btree ("key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "product_features_parent_feature_id_idx" ON "product_features" USING btree ("parent_feature_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "product_features_category_idx" ON "product_features" USING btree ("category");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "school_feature_entitlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"feature_id" uuid NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"enabled_at" timestamp with time zone,
	"enabled_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "school_feature_entitlements" ADD CONSTRAINT "school_feature_entitlements_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "school_feature_entitlements" ADD CONSTRAINT "school_feature_entitlements_feature_id_product_features_id_fk" FOREIGN KEY ("feature_id") REFERENCES "public"."product_features"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "school_feature_entitlements" ADD CONSTRAINT "school_feature_entitlements_enabled_by_platform_admin_users_id_fk" FOREIGN KEY ("enabled_by") REFERENCES "public"."platform_admin_users"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "school_feature_entitlements" ADD CONSTRAINT "school_feature_entitlements_updated_by_platform_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."platform_admin_users"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "school_feature_entitlements_school_feature_key" ON "school_feature_entitlements" USING btree ("school_id","feature_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "school_feature_entitlements_school_id_idx" ON "school_feature_entitlements" USING btree ("school_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "school_feature_entitlement_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"feature_id" uuid NOT NULL,
	"previous_enabled" boolean,
	"new_enabled" boolean NOT NULL,
	"actor_platform_admin_id" uuid,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "school_feature_entitlement_events" ADD CONSTRAINT "school_feature_entitlement_events_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "school_feature_entitlement_events" ADD CONSTRAINT "school_feature_entitlement_events_feature_id_product_features_id_fk" FOREIGN KEY ("feature_id") REFERENCES "public"."product_features"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "school_feature_entitlement_events" ADD CONSTRAINT "school_feature_entitlement_events_actor_platform_admin_id_platform_admin_users_id_fk" FOREIGN KEY ("actor_platform_admin_id") REFERENCES "public"."platform_admin_users"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "school_feature_entitlement_events_school_id_idx" ON "school_feature_entitlement_events" USING btree ("school_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "school_feature_entitlement_events_created_at_idx" ON "school_feature_entitlement_events" USING btree ("created_at");