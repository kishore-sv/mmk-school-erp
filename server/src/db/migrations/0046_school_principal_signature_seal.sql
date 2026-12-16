ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'principal_signature';--> statement-breakpoint
ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'school_seal';--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "principal_signature_storage_key" text;--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "school_seal_storage_key" text;--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "principal_signature_updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "school_seal_updated_at" timestamp with time zone;--> statement-breakpoint
