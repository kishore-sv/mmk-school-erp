ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'teacher_photo';--> statement-breakpoint
ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'parent_photo';--> statement-breakpoint
ALTER TYPE "public"."guardian_relationship_type" ADD VALUE IF NOT EXISTS 'grandparent';--> statement-breakpoint
CREATE TYPE "public"."staff_employment_type" AS ENUM('full_time', 'part_time', 'contract', 'temporary');--> statement-breakpoint
CREATE TYPE "public"."staff_employment_status" AS ENUM('active', 'on_leave', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."staff_profile_status" AS ENUM('active', 'inactive', 'archived');--> statement-breakpoint
CREATE TYPE "public"."department_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."parent_profile_status" AS ENUM('active', 'inactive', 'archived');--> statement-breakpoint
CREATE TYPE "public"."assignment_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."staff_draft_status" AS ENUM('draft', 'submitted', 'discarded');--> statement-breakpoint
CREATE TYPE "public"."parent_draft_status" AS ENUM('draft', 'submitted', 'discarded');--> statement-breakpoint
CREATE TABLE "school_departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"description" text,
	"head_staff_id" uuid,
	"status" "department_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "school_staff_counters" (
	"school_id" uuid PRIMARY KEY NOT NULL,
	"next_number" integer DEFAULT 1 NOT NULL
);--> statement-breakpoint
CREATE TABLE "school_parent_counters" (
	"school_id" uuid PRIMARY KEY NOT NULL,
	"next_number" integer DEFAULT 1 NOT NULL
);--> statement-breakpoint
CREATE TABLE "staff_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"employee_id" text NOT NULL,
	"staff_number" text NOT NULL,
	"first_name" text NOT NULL,
	"middle_name" text,
	"last_name" text NOT NULL,
	"display_name" text NOT NULL,
	"date_of_birth" date,
	"gender" "student_gender",
	"blood_group" text,
	"photo_object_key" text,
	"personal_email" text,
	"personal_phone" text,
	"personal_phone_alt" text,
	"department_id" uuid,
	"designation" text NOT NULL,
	"employment_type" "staff_employment_type" DEFAULT 'full_time' NOT NULL,
	"employment_status" "staff_employment_status" DEFAULT 'active' NOT NULL,
	"joining_date" date NOT NULL,
	"reporting_manager_id" uuid,
	"work_email" text NOT NULL,
	"work_phone" text,
	"qualification" text,
	"specialization" text,
	"years_experience" integer,
	"address_line1" text NOT NULL,
	"address_line2" text,
	"city" text NOT NULL,
	"state" text NOT NULL,
	"postal_code" text NOT NULL,
	"country" text NOT NULL,
	"emergency_contact_name" text,
	"emergency_contact_relationship" text,
	"emergency_contact_phone" text,
	"internal_notes" text,
	"status" "staff_profile_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "staff_registration_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"admin_account_id" uuid NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "staff_draft_status" DEFAULT 'draft' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "staff_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"login_username" text NOT NULL,
	"password_hash" text NOT NULL,
	"must_change_password" boolean DEFAULT true NOT NULL,
	"status" "student_account_status" DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp with time zone,
	"provisioned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "teacher_subject_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"grade_id" uuid,
	"section_id" uuid,
	"is_primary" boolean DEFAULT false NOT NULL,
	"status" "assignment_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "teacher_section_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"grade_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"status" "assignment_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "parent_profiles" ADD COLUMN "parent_number" text;--> statement-breakpoint
ALTER TABLE "parent_profiles" ADD COLUMN "first_name" text;--> statement-breakpoint
ALTER TABLE "parent_profiles" ADD COLUMN "middle_name" text;--> statement-breakpoint
ALTER TABLE "parent_profiles" ADD COLUMN "last_name" text;--> statement-breakpoint
ALTER TABLE "parent_profiles" ADD COLUMN "date_of_birth" date;--> statement-breakpoint
ALTER TABLE "parent_profiles" ADD COLUMN "gender" "student_gender";--> statement-breakpoint
ALTER TABLE "parent_profiles" ADD COLUMN "photo_object_key" text;--> statement-breakpoint
ALTER TABLE "parent_profiles" ADD COLUMN "status" "parent_profile_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
CREATE TABLE "parent_registration_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"admin_account_id" uuid NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "parent_draft_status" DEFAULT 'draft' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "parent_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"parent_profile_id" uuid NOT NULL,
	"login_username" text NOT NULL,
	"password_hash" text NOT NULL,
	"must_change_password" boolean DEFAULT true NOT NULL,
	"status" "student_account_status" DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp with time zone,
	"provisioned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "school_departments" ADD CONSTRAINT "school_departments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_staff_counters" ADD CONSTRAINT "school_staff_counters_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_parent_counters" ADD CONSTRAINT "school_parent_counters_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_department_id_school_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."school_departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_reporting_manager_id_staff_profiles_id_fk" FOREIGN KEY ("reporting_manager_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_registration_drafts" ADD CONSTRAINT "staff_registration_drafts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_registration_drafts" ADD CONSTRAINT "staff_registration_drafts_admin_account_id_school_admin_accounts_id_fk" FOREIGN KEY ("admin_account_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_accounts" ADD CONSTRAINT "staff_accounts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_accounts" ADD CONSTRAINT "staff_accounts_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_subject_assignments" ADD CONSTRAINT "teacher_subject_assignments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_subject_assignments" ADD CONSTRAINT "teacher_subject_assignments_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_subject_assignments" ADD CONSTRAINT "teacher_subject_assignments_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_subject_assignments" ADD CONSTRAINT "teacher_subject_assignments_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_subject_assignments" ADD CONSTRAINT "teacher_subject_assignments_grade_id_grades_id_fk" FOREIGN KEY ("grade_id") REFERENCES "public"."grades"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_subject_assignments" ADD CONSTRAINT "teacher_subject_assignments_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_section_assignments" ADD CONSTRAINT "teacher_section_assignments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_section_assignments" ADD CONSTRAINT "teacher_section_assignments_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_section_assignments" ADD CONSTRAINT "teacher_section_assignments_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_section_assignments" ADD CONSTRAINT "teacher_section_assignments_grade_id_grades_id_fk" FOREIGN KEY ("grade_id") REFERENCES "public"."grades"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_section_assignments" ADD CONSTRAINT "teacher_section_assignments_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_registration_drafts" ADD CONSTRAINT "parent_registration_drafts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_registration_drafts" ADD CONSTRAINT "parent_registration_drafts_admin_account_id_school_admin_accounts_id_fk" FOREIGN KEY ("admin_account_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_accounts" ADD CONSTRAINT "parent_accounts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_accounts" ADD CONSTRAINT "parent_accounts_parent_profile_id_parent_profiles_id_fk" FOREIGN KEY ("parent_profile_id") REFERENCES "public"."parent_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_departments" ADD CONSTRAINT "school_departments_head_staff_id_staff_profiles_id_fk" FOREIGN KEY ("head_staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "school_departments_school_code_key" ON "school_departments" ("school_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "school_departments_school_name_key" ON "school_departments" ("school_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_school_employee_id_key" ON "staff_profiles" ("school_id","employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_school_staff_number_key" ON "staff_profiles" ("school_id","staff_number");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_accounts_staff_key" ON "staff_accounts" ("staff_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_accounts_school_username_key" ON "staff_accounts" ("school_id","login_username");--> statement-breakpoint
CREATE UNIQUE INDEX "parent_accounts_parent_key" ON "parent_accounts" ("parent_profile_id");--> statement-breakpoint
CREATE UNIQUE INDEX "parent_accounts_school_username_key" ON "parent_accounts" ("school_id","login_username");--> statement-breakpoint
CREATE UNIQUE INDEX "parent_profiles_school_parent_number_key" ON "parent_profiles" ("school_id","parent_number");--> statement-breakpoint
CREATE UNIQUE INDEX "guardian_relationships_student_parent_key" ON "guardian_relationships" ("school_id","student_id","parent_profile_id") WHERE "guardian_relationships"."status" = 'active';--> statement-breakpoint
CREATE INDEX "staff_profiles_school_department_idx" ON "staff_profiles" ("school_id","department_id");--> statement-breakpoint
CREATE INDEX "teacher_subject_assignments_staff_year_idx" ON "teacher_subject_assignments" ("school_id","staff_id","academic_year_id");--> statement-breakpoint
CREATE INDEX "teacher_section_assignments_staff_year_idx" ON "teacher_section_assignments" ("school_id","staff_id","academic_year_id");--> statement-breakpoint