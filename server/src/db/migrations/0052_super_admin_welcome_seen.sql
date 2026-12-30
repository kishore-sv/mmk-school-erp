ALTER TABLE "school_admin_accounts"
  ADD COLUMN IF NOT EXISTS "super_admin_welcome_seen_at" timestamp with time zone;
--> statement-breakpoint
UPDATE "school_admin_accounts"
SET "super_admin_welcome_seen_at" = COALESCE("last_login_at", "created_at")
WHERE "is_super_admin" = true
  AND "super_admin_welcome_seen_at" IS NULL
  AND "last_login_at" IS NOT NULL;