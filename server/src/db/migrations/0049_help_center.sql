CREATE TYPE "help_article_status" AS ENUM ('draft', 'published');
--> statement-breakpoint
CREATE TYPE "help_article_platform" AS ENUM ('web', 'mobile', 'both');
--> statement-breakpoint
CREATE TYPE "help_feedback_actor_kind" AS ENUM ('school_admin', 'portal_user');
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "school_portal_support_settings" (
	"school_id" uuid PRIMARY KEY NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
	"support_email" text,
	"support_phone" text,
	"email_enabled" boolean DEFAULT false NOT NULL,
	"phone_enabled" boolean DEFAULT false NOT NULL,
	"support_availability" text,
	"support_message" text,
	"updated_by" uuid REFERENCES "school_admin_accounts"("id") ON DELETE SET NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "help_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"audiences" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "help_categories_slug_key" ON "help_categories" ("slug");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "help_articles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL REFERENCES "help_categories"("id") ON DELETE RESTRICT,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"body_markdown" text NOT NULL,
	"status" "help_article_status" DEFAULT 'draft' NOT NULL,
	"audiences" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"platforms" "help_article_platform" DEFAULT 'both' NOT NULL,
	"reading_minutes" integer DEFAULT 3 NOT NULL,
	"module_key" text,
	"keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"prerequisites" text,
	"is_faq" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"updated_by_platform_admin_id" uuid REFERENCES "platform_admin_users"("id") ON DELETE SET NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"search_vector" tsvector GENERATED ALWAYS AS (
		setweight(to_tsvector('english', coalesce("title", '')), 'A') ||
		setweight(to_tsvector('english', coalesce("summary", '')), 'B') ||
		setweight(to_tsvector('english', coalesce("body_markdown", '')), 'C') ||
		setweight(to_tsvector('english', coalesce("prerequisites", '')), 'D')
	) STORED
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "help_articles_slug_key" ON "help_articles" ("slug");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "help_articles_status_idx" ON "help_articles" ("status", "published_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "help_articles_category_idx" ON "help_articles" ("category_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "help_articles_search_idx" ON "help_articles" USING gin ("search_vector");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "help_article_related" (
	"article_id" uuid NOT NULL REFERENCES "help_articles"("id") ON DELETE CASCADE,
	"related_article_id" uuid NOT NULL REFERENCES "help_articles"("id") ON DELETE CASCADE,
	CONSTRAINT "help_article_related_pk" PRIMARY KEY ("article_id", "related_article_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "help_article_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"article_id" uuid NOT NULL REFERENCES "help_articles"("id") ON DELETE CASCADE,
	"school_id" uuid REFERENCES "schools"("id") ON DELETE SET NULL,
	"helpful" boolean NOT NULL,
	"comment" text,
	"actor_kind" "help_feedback_actor_kind" NOT NULL,
	"actor_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "help_article_feedback_article_idx" ON "help_article_feedback" ("article_id", "created_at");