CREATE TABLE "school_admin_action_otps" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "actor_admin_id" uuid NOT NULL REFERENCES "school_admin_accounts"("id") ON DELETE cascade,
  "action" text NOT NULL,
  "otp_hash" text NOT NULL,
  "attempts" integer NOT NULL DEFAULT 0,
  "expires_at" timestamptz NOT NULL,
  "consumed_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "school_admin_action_otps_actor_action_idx"
  ON "school_admin_action_otps" ("actor_admin_id", "action", "created_at" DESC);