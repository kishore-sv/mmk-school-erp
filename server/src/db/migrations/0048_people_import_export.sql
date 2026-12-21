CREATE TYPE "people_import_kind" AS ENUM('student', 'teacher');--> statement-breakpoint
CREATE TYPE "people_import_batch_status" AS ENUM('previewed', 'processing', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "people_import_row_status" AS ENUM('valid', 'warning', 'error', 'duplicate');--> statement-breakpoint
CREATE TABLE "people_import_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"actor_admin_id" uuid NOT NULL,
	"kind" "people_import_kind" NOT NULL,
	"status" "people_import_batch_status" NOT NULL DEFAULT 'previewed',
	"original_filename" text,
	"summary" jsonb,
	"confirm_idempotency_key" text,
	"total_rows" integer NOT NULL DEFAULT 0,
	"valid_rows" integer NOT NULL DEFAULT 0,
	"warning_rows" integer NOT NULL DEFAULT 0,
	"error_rows" integer NOT NULL DEFAULT 0,
	"duplicate_rows" integer NOT NULL DEFAULT 0,
	"imported_count" integer NOT NULL DEFAULT 0,
	"skipped_count" integer NOT NULL DEFAULT 0,
	"failed_count" integer NOT NULL DEFAULT 0,
	"parents_created_count" integer NOT NULL DEFAULT 0,
	"parents_linked_count" integer NOT NULL DEFAULT 0,
	"portal_accounts_created" integer NOT NULL DEFAULT 0,
	"error_message" text,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "people_import_rows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"row_number" integer NOT NULL,
	"original_values" jsonb NOT NULL,
	"mapped_payload" jsonb,
	"status" "people_import_row_status" NOT NULL,
	"issues" jsonb NOT NULL DEFAULT '[]',
	"preview_label" text,
	"result_entity_id" uuid,
	"result_error" text,
	"parents_created" integer NOT NULL DEFAULT 0,
	"parents_linked" integer NOT NULL DEFAULT 0,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "people_import_batches" ADD CONSTRAINT "people_import_batches_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people_import_batches" ADD CONSTRAINT "people_import_batches_actor_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("actor_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people_import_rows" ADD CONSTRAINT "people_import_rows_batch_id_people_import_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."people_import_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people_import_rows" ADD CONSTRAINT "people_import_rows_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "people_import_batches_school_created_idx" ON "people_import_batches" ("school_id","created_at");--> statement-breakpoint
CREATE INDEX "people_import_rows_batch_row_idx" ON "people_import_rows" ("batch_id","row_number");--> statement-breakpoint
CREATE UNIQUE INDEX "people_import_batches_idempotency_key" ON "people_import_batches" ("school_id","confirm_idempotency_key") WHERE "confirm_idempotency_key" IS NOT NULL;