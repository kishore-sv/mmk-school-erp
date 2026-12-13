CREATE TYPE "admission_enquiry_status" AS ENUM('open', 'in_progress', 'waiting_for_parent', 'resolved');
--> statement-breakpoint
CREATE TYPE "admission_cycle_status" AS ENUM('draft', 'open', 'closed');
--> statement-breakpoint
CREATE TABLE "admission_cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"status" "admission_cycle_status" DEFAULT 'draft' NOT NULL,
	"opens_on" date,
	"closes_on" date,
	"application_fee_enabled" boolean DEFAULT false NOT NULL,
	"default_application_fee_paise" integer,
	"grade_fee_overrides" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"eligible_grade_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_portal_site" (
	"school_id" uuid PRIMARY KEY NOT NULL,
	"draft_website" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"published_website" jsonb,
	"draft_form_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"published_form_config" jsonb,
	"published_form_version" integer DEFAULT 0 NOT NULL,
	"published_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_portal_custom_domains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"hostname" text NOT NULL,
	"verified_at" timestamp with time zone,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_applicant_signup_otps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"email" text NOT NULL,
	"otp_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"consumed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_enquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"applicant_account_id" uuid,
	"reference_number" text NOT NULL,
	"status" "admission_enquiry_status" DEFAULT 'open' NOT NULL,
	"contact_name" text NOT NULL,
	"contact_email" text NOT NULL,
	"contact_phone" text,
	"subject" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_enquiry_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"author_kind" text NOT NULL,
	"author_id" uuid,
	"body" text NOT NULL,
	"attachment_upload_id" uuid,
	"is_internal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_application_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"application_id" uuid NOT NULL,
	"applicant_account_id" uuid NOT NULL,
	"amount_paise" integer NOT NULL,
	"status" text DEFAULT 'initiated' NOT NULL,
	"provider" text DEFAULT 'paytm' NOT NULL,
	"internal_order_id" text NOT NULL,
	"provider_order_id" text,
	"idempotency_key" text,
	"metadata" jsonb,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admission_applications" ADD COLUMN "form_config_version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "admission_cycles" ADD CONSTRAINT "admission_cycles_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_cycles" ADD CONSTRAINT "admission_cycles_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_portal_site" ADD CONSTRAINT "admission_portal_site_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_portal_custom_domains" ADD CONSTRAINT "admission_portal_custom_domains_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applicant_signup_otps" ADD CONSTRAINT "admission_applicant_signup_otps_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_enquiries" ADD CONSTRAINT "admission_enquiries_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_enquiries" ADD CONSTRAINT "admission_enquiries_applicant_account_id_admission_applicant_accounts_id_fk" FOREIGN KEY ("applicant_account_id") REFERENCES "public"."admission_applicant_accounts"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_enquiry_messages" ADD CONSTRAINT "admission_enquiry_messages_enquiry_id_admission_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."admission_enquiries"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_enquiry_messages" ADD CONSTRAINT "admission_enquiry_messages_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_enquiry_messages" ADD CONSTRAINT "admission_enquiry_messages_attachment_upload_id_storage_uploads_id_fk" FOREIGN KEY ("attachment_upload_id") REFERENCES "public"."storage_uploads"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_payments" ADD CONSTRAINT "admission_application_payments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_payments" ADD CONSTRAINT "admission_application_payments_application_id_admission_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."admission_applications"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_payments" ADD CONSTRAINT "admission_application_payments_applicant_account_id_admission_applicant_accounts_id_fk" FOREIGN KEY ("applicant_account_id") REFERENCES "public"."admission_applicant_accounts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_cycles_school_year" ON "admission_cycles" USING btree ("school_id","academic_year_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_portal_custom_domains_hostname" ON "admission_portal_custom_domains" USING btree ("hostname");
--> statement-breakpoint
CREATE INDEX "admission_applicant_signup_otps_school_email" ON "admission_applicant_signup_otps" USING btree ("school_id","email","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_enquiries_school_reference" ON "admission_enquiries" USING btree ("school_id","reference_number");
--> statement-breakpoint
CREATE INDEX "admission_enquiry_messages_enquiry" ON "admission_enquiry_messages" USING btree ("enquiry_id","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_application_payments_internal_order" ON "admission_application_payments" USING btree ("school_id","internal_order_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_application_payments_idempotency" ON "admission_application_payments" USING btree ("school_id","idempotency_key") WHERE "idempotency_key" IS NOT NULL;