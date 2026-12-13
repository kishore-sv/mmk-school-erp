CREATE TYPE "admission_enquiry_channel" AS ENUM('parent_query', 'public_contact');
--> statement-breakpoint
ALTER TYPE "storage_upload_purpose" ADD VALUE IF NOT EXISTS 'admission_enquiry_attachment';
--> statement-breakpoint
ALTER TABLE "admission_enquiries" ADD COLUMN "channel" "admission_enquiry_channel" DEFAULT 'parent_query' NOT NULL;
--> statement-breakpoint
ALTER TABLE "admission_enquiries" ADD COLUMN "application_id" uuid;
--> statement-breakpoint
ALTER TABLE "admission_enquiries" ADD COLUMN "follow_up_outcome" text;
--> statement-breakpoint
UPDATE "admission_enquiries"
SET "channel" = CASE
  WHEN "applicant_account_id" IS NULL THEN 'public_contact'::"admission_enquiry_channel"
  ELSE 'parent_query'::"admission_enquiry_channel"
END;
--> statement-breakpoint
CREATE TABLE "admission_enquiry_status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"from_status" "admission_enquiry_status",
	"to_status" "admission_enquiry_status" NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_id" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admission_enquiries" ADD CONSTRAINT "admission_enquiries_application_id_admission_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."admission_applications"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_enquiry_status_history" ADD CONSTRAINT "admission_enquiry_status_history_enquiry_id_admission_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."admission_enquiries"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_enquiry_status_history" ADD CONSTRAINT "admission_enquiry_status_history_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "admission_enquiries_school_channel_status_idx" ON "admission_enquiries" USING btree ("school_id","channel","status","updated_at");
--> statement-breakpoint
CREATE INDEX "admission_enquiry_status_history_enquiry_idx" ON "admission_enquiry_status_history" USING btree ("enquiry_id","created_at");