ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'transport_driver_photo';--> statement-breakpoint
ALTER TABLE "transport_routes" ADD COLUMN "driver_photo_object_key" text;