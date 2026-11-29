ALTER TYPE "school_admin_invite_status" ADD VALUE 'suspended';

CREATE TYPE "school_admin_role_status" AS ENUM ('active', 'inactive');

ALTER TABLE "school_admin_accounts"
  ADD COLUMN IF NOT EXISTS "is_super_admin" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "role_id" uuid,
  ADD COLUMN IF NOT EXISTS "permissions_revision" integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null;

CREATE TABLE "school_admin_roles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "status" "school_admin_role_status" NOT NULL DEFAULT 'active',
  "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "school_admin_roles_school_name_key" UNIQUE ("school_id", "name")
);

ALTER TABLE "school_admin_accounts"
  ADD CONSTRAINT "school_admin_accounts_role_id_fkey"
  FOREIGN KEY ("role_id") REFERENCES "school_admin_roles"("id") ON DELETE set null;

CREATE TABLE "school_admin_role_permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "role_id" uuid NOT NULL REFERENCES "school_admin_roles"("id") ON DELETE cascade,
  "resource_key" text NOT NULL,
  "can_read" boolean NOT NULL DEFAULT false,
  "can_write" boolean NOT NULL DEFAULT false,
  CONSTRAINT "school_admin_role_permissions_role_resource_key" UNIQUE ("role_id", "resource_key"),
  CONSTRAINT "school_admin_role_permissions_write_implies_read" CHECK (NOT "can_write" OR "can_read")
);

CREATE TABLE "school_admin_role_actions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "role_id" uuid NOT NULL REFERENCES "school_admin_roles"("id") ON DELETE cascade,
  "resource_key" text NOT NULL,
  "action_key" text NOT NULL,
  CONSTRAINT "school_admin_role_actions_unique" UNIQUE ("role_id", "resource_key", "action_key")
);

CREATE INDEX "school_admin_roles_school_idx" ON "school_admin_roles" ("school_id");
CREATE INDEX "school_admin_role_permissions_role_idx" ON "school_admin_role_permissions" ("role_id");
CREATE INDEX "school_admin_role_actions_role_idx" ON "school_admin_role_actions" ("role_id");

-- First administrator per school (earliest created) becomes super admin.
UPDATE "school_admin_accounts" AS a
SET "is_super_admin" = true
FROM (
  SELECT DISTINCT ON ("school_id") "id"
  FROM "school_admin_accounts"
  ORDER BY "school_id", "created_at" ASC, "id" ASC
) AS first_admin
WHERE a."id" = first_admin."id" AND a."is_super_admin" = false;