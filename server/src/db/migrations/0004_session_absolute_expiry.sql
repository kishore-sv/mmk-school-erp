ALTER TABLE "platform_admin_sessions" ADD COLUMN IF NOT EXISTS "absolute_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "school_admin_sessions" ADD COLUMN IF NOT EXISTS "absolute_expires_at" timestamp with time zone;--> statement-breakpoint
UPDATE "platform_admin_sessions" SET "absolute_expires_at" = "expires_at" WHERE "absolute_expires_at" IS NULL;--> statement-breakpoint
UPDATE "school_admin_sessions" SET "absolute_expires_at" = "expires_at" WHERE "absolute_expires_at" IS NULL;--> statement-breakpoint
ALTER TABLE "platform_admin_sessions" ALTER COLUMN "absolute_expires_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "school_admin_sessions" ALTER COLUMN "absolute_expires_at" SET NOT NULL;