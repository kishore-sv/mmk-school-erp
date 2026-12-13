ALTER TYPE "storage_upload_purpose" ADD VALUE IF NOT EXISTS 'admission_document';
--> statement-breakpoint
CREATE TYPE "admission_application_status" AS ENUM('draft', 'submitted', 'under_review', 'correction_required', 'accepted', 'rejected', 'withdrawn', 'enrolled');
--> statement-breakpoint
CREATE TYPE "admission_application_payment_status" AS ENUM('not_required', 'pending', 'paid', 'failed');
--> statement-breakpoint
CREATE TYPE "admission_document_verification_status" AS ENUM('pending', 'verified', 'rejected');
--> statement-breakpoint
CREATE TYPE "admission_event_visibility" AS ENUM('parent_visible', 'admin_only');
--> statement-breakpoint
CREATE TABLE "school_admission_application_counters" (
	"school_id" uuid PRIMARY KEY NOT NULL,
	"next_number" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_applicant_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"email_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_applicant_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"applicant_account_id" uuid NOT NULL,
	"refresh_token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"application_number" text NOT NULL,
	"status" "admission_application_status" DEFAULT 'draft' NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"grade_id" uuid NOT NULL,
	"applicant_account_id" uuid,
	"applicant_first_name" text NOT NULL,
	"applicant_last_name" text NOT NULL,
	"date_of_birth" date NOT NULL,
	"gender" text,
	"address_line1" text,
	"address_line2" text,
	"city" text,
	"state" text,
	"postal_code" text,
	"previous_school" text,
	"parent_first_name" text,
	"parent_last_name" text,
	"parent_email" text,
	"parent_phone" text,
	"parent_address_line1" text,
	"linked_parent_profile_id" uuid,
	"form_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"payment_status" "admission_application_payment_status" DEFAULT 'not_required' NOT NULL,
	"application_fee_amount_paise" integer,
	"payment_transaction_ref" text,
	"paid_at" timestamp with time zone,
	"active_correction_request_id" uuid,
	"correction_deadline" date,
	"rejection_reason" text,
	"enrolled_student_id" uuid,
	"submitted_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"rejected_at" timestamp with time zone,
	"enrolled_at" timestamp with time zone,
	"status_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_application_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"document_key" text NOT NULL,
	"label" text NOT NULL,
	"storage_upload_id" uuid NOT NULL,
	"verification_status" "admission_document_verification_status" DEFAULT 'pending' NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_application_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"summary" text NOT NULL,
	"visibility" "admission_event_visibility" DEFAULT 'parent_visible' NOT NULL,
	"actor_kind" text,
	"actor_id" uuid,
	"actor_label" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_application_admin_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"body" text NOT NULL,
	"author_admin_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admission_application_correction_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"requested_by_admin_id" uuid NOT NULL,
	"field_keys" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"document_keys" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"instructions" text NOT NULL,
	"deadline" date,
	"fulfilled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "school_admission_application_counters" ADD CONSTRAINT "school_admission_application_counters_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applicant_accounts" ADD CONSTRAINT "admission_applicant_accounts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applicant_sessions" ADD CONSTRAINT "admission_applicant_sessions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applicant_sessions" ADD CONSTRAINT "admission_applicant_sessions_applicant_account_id_admission_applicant_accounts_id_fk" FOREIGN KEY ("applicant_account_id") REFERENCES "public"."admission_applicant_accounts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_grade_id_grades_id_fk" FOREIGN KEY ("grade_id") REFERENCES "public"."grades"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_applicant_account_id_admission_applicant_accounts_id_fk" FOREIGN KEY ("applicant_account_id") REFERENCES "public"."admission_applicant_accounts"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_linked_parent_profile_id_parent_profiles_id_fk" FOREIGN KEY ("linked_parent_profile_id") REFERENCES "public"."parent_profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_documents" ADD CONSTRAINT "admission_application_documents_application_id_admission_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."admission_applications"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_documents" ADD CONSTRAINT "admission_application_documents_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_documents" ADD CONSTRAINT "admission_application_documents_storage_upload_id_storage_uploads_id_fk" FOREIGN KEY ("storage_upload_id") REFERENCES "public"."storage_uploads"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_events" ADD CONSTRAINT "admission_application_events_application_id_admission_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."admission_applications"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_events" ADD CONSTRAINT "admission_application_events_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_admin_notes" ADD CONSTRAINT "admission_application_admin_notes_application_id_admission_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."admission_applications"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_admin_notes" ADD CONSTRAINT "admission_application_admin_notes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_admin_notes" ADD CONSTRAINT "admission_application_admin_notes_author_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("author_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_correction_requests" ADD CONSTRAINT "admission_application_correction_requests_application_id_admission_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."admission_applications"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_correction_requests" ADD CONSTRAINT "admission_application_correction_requests_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admission_application_correction_requests" ADD CONSTRAINT "admission_application_correction_requests_requested_by_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("requested_by_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_applicant_accounts_school_email" ON "admission_applicant_accounts" USING btree ("school_id","email");
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_applicant_sessions_refresh_hash" ON "admission_applicant_sessions" USING btree ("refresh_token_hash");
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_applications_school_number" ON "admission_applications" USING btree ("school_id","application_number");
--> statement-breakpoint
CREATE INDEX "admission_applications_school_status" ON "admission_applications" USING btree ("school_id","status","updated_at");
--> statement-breakpoint
CREATE INDEX "admission_applications_school_year" ON "admission_applications" USING btree ("school_id","academic_year_id");
--> statement-breakpoint
CREATE INDEX "admission_applications_duplicate_idx" ON "admission_applications" USING btree ("school_id","academic_year_id","grade_id","date_of_birth");
--> statement-breakpoint
CREATE INDEX "admission_application_documents_app_idx" ON "admission_application_documents" USING btree ("application_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "admission_application_documents_app_key" ON "admission_application_documents" USING btree ("application_id","document_key");
--> statement-breakpoint
CREATE INDEX "admission_application_events_app_idx" ON "admission_application_events" USING btree ("application_id","created_at");
--> statement-breakpoint
CREATE INDEX "admission_application_admin_notes_app_idx" ON "admission_application_admin_notes" USING btree ("application_id","created_at");
--> statement-breakpoint
CREATE INDEX "admission_correction_requests_app_idx" ON "admission_application_correction_requests" USING btree ("application_id");