CREATE TYPE "exam_structure_entry_status" AS ENUM ('active', 'inactive', 'archived');
--> statement-breakpoint
CREATE TYPE "examination_status" AS ENUM ('draft', 'scheduled', 'ongoing', 'marks_entry_open', 'marks_entry_closed', 'under_review', 'approved', 'published', 'completed', 'archived');
--> statement-breakpoint
CREATE TYPE "exam_marks_submission_status" AS ENUM ('not_started', 'draft', 'submitted', 'under_review', 'correction_required', 'approved', 'locked');
--> statement-breakpoint
CREATE TYPE "exam_student_result_status" AS ENUM ('present', 'absent', 'exempt');
--> statement-breakpoint
CREATE TYPE "exam_evaluator_source" AS ENUM ('teacher_assignment', 'admin_override');
--> statement-breakpoint
CREATE TYPE "exam_publication_status" AS ENUM ('published', 'superseded');
--> statement-breakpoint
CREATE TABLE "exam_structure_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "grade_id" uuid NOT NULL REFERENCES "grades"("id") ON DELETE cascade,
  "section_id" uuid NOT NULL REFERENCES "sections"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "code" text,
  "display_order" integer DEFAULT 0 NOT NULL,
  "description" text,
  "category" text,
  "status" "exam_structure_entry_status" DEFAULT 'active' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_structure_entry_subjects" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "structure_entry_id" uuid NOT NULL REFERENCES "exam_structure_entries"("id") ON DELETE cascade,
  "subject_id" uuid NOT NULL REFERENCES "subjects"("id") ON DELETE restrict,
  "max_marks" integer NOT NULL,
  "passing_marks" integer,
  "include_in_final" boolean DEFAULT true NOT NULL,
  "instructions" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_structure_subject_components" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "structure_entry_subject_id" uuid NOT NULL REFERENCES "exam_structure_entry_subjects"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "max_marks" integer NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examinations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "grade_id" uuid NOT NULL REFERENCES "grades"("id") ON DELETE cascade,
  "section_id" uuid NOT NULL REFERENCES "sections"("id") ON DELETE cascade,
  "structure_entry_id" uuid NOT NULL REFERENCES "exam_structure_entries"("id") ON DELETE restrict,
  "exam_start_date" date,
  "exam_end_date" date,
  "description" text,
  "marks_entry_opens_at" timestamp with time zone,
  "marks_entry_closes_at" timestamp with time zone,
  "status" "examination_status" DEFAULT 'draft' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_subject_configs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "examination_id" uuid NOT NULL REFERENCES "examinations"("id") ON DELETE cascade,
  "subject_id" uuid NOT NULL REFERENCES "subjects"("id") ON DELETE restrict,
  "max_marks" integer NOT NULL,
  "passing_marks" integer,
  "include_in_final" boolean DEFAULT true NOT NULL,
  "instructions" text,
  "exam_date" date,
  "exam_start_time" text,
  "exam_end_time" text,
  "room_name" text,
  "schedule_instructions" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_subject_components" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "examination_subject_config_id" uuid NOT NULL REFERENCES "examination_subject_configs"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "max_marks" integer NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_marks_assignments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "examination_id" uuid NOT NULL REFERENCES "examinations"("id") ON DELETE cascade,
  "subject_id" uuid NOT NULL REFERENCES "subjects"("id") ON DELETE restrict,
  "evaluator_staff_id" uuid NOT NULL REFERENCES "staff_profiles"("id") ON DELETE restrict,
  "evaluator_source" "exam_evaluator_source" DEFAULT 'teacher_assignment' NOT NULL,
  "teacher_assignment_id" uuid,
  "eligible_student_count" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_marks_submissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "assignment_id" uuid NOT NULL REFERENCES "examination_marks_assignments"("id") ON DELETE cascade,
  "status" "exam_marks_submission_status" DEFAULT 'not_started' NOT NULL,
  "submitted_by_staff_id" uuid REFERENCES "staff_profiles"("id") ON DELETE set null,
  "submitted_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "submitted_at" timestamp with time zone,
  "approved_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "approved_at" timestamp with time zone,
  "return_reason" text,
  "returned_at" timestamp with time zone,
  "revision_number" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_marks_submission_revisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "submission_id" uuid NOT NULL REFERENCES "examination_marks_submissions"("id") ON DELETE cascade,
  "revision_number" integer NOT NULL,
  "snapshot" jsonb NOT NULL,
  "reason" text,
  "created_by_staff_id" uuid REFERENCES "staff_profiles"("id") ON DELETE set null,
  "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_student_subject_results" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "examination_id" uuid NOT NULL REFERENCES "examinations"("id") ON DELETE cascade,
  "subject_id" uuid NOT NULL REFERENCES "subjects"("id") ON DELETE restrict,
  "student_enrollment_id" uuid NOT NULL REFERENCES "student_enrollments"("id") ON DELETE cascade,
  "submission_id" uuid NOT NULL REFERENCES "examination_marks_submissions"("id") ON DELETE restrict,
  "status" "exam_student_result_status" DEFAULT 'present' NOT NULL,
  "marks_obtained" numeric(8, 2),
  "component_marks" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_publications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "examination_id" uuid NOT NULL REFERENCES "examinations"("id") ON DELETE restrict,
  "version_number" integer DEFAULT 1 NOT NULL,
  "status" "exam_publication_status" DEFAULT 'published' NOT NULL,
  "published_by_admin_id" uuid NOT NULL REFERENCES "school_admin_accounts"("id") ON DELETE restrict,
  "published_at" timestamp with time zone DEFAULT now() NOT NULL,
  "grading_pass_percentage" numeric(5, 2) NOT NULL,
  "grading_bands_snapshot" jsonb NOT NULL,
  "results_snapshot" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report_card_display_settings" (
  "school_id" uuid PRIMARY KEY REFERENCES "schools"("id") ON DELETE cascade,
  "show_logo" boolean DEFAULT true NOT NULL,
  "show_address" boolean DEFAULT true NOT NULL,
  "show_class_teacher_remarks" boolean DEFAULT false NOT NULL,
  "show_principal_remarks" boolean DEFAULT false NOT NULL,
  "show_grade" boolean DEFAULT true NOT NULL,
  "show_percentage" boolean DEFAULT true NOT NULL,
  "show_rank" boolean DEFAULT false NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "exam_structure_entries_scope_name_key" ON "exam_structure_entries" ("school_id", "academic_year_id", "grade_id", "section_id", "name");
--> statement-breakpoint
CREATE INDEX "exam_structure_entries_scope_idx" ON "exam_structure_entries" ("school_id", "academic_year_id", "grade_id", "section_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "exam_structure_entry_subjects_entry_subject_key" ON "exam_structure_entry_subjects" ("structure_entry_id", "subject_id");
--> statement-breakpoint
CREATE INDEX "exam_structure_entry_subjects_school_entry_idx" ON "exam_structure_entry_subjects" ("school_id", "structure_entry_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "exam_structure_subject_components_name_key" ON "exam_structure_subject_components" ("structure_entry_subject_id", "name");
--> statement-breakpoint
CREATE UNIQUE INDEX "examinations_scope_structure_key" ON "examinations" ("school_id", "academic_year_id", "grade_id", "section_id", "structure_entry_id");
--> statement-breakpoint
CREATE INDEX "examinations_list_idx" ON "examinations" ("school_id", "academic_year_id", "grade_id", "section_id", "status");
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_subject_configs_exam_subject_key" ON "examination_subject_configs" ("examination_id", "subject_id");
--> statement-breakpoint
CREATE INDEX "examination_subject_configs_exam_idx" ON "examination_subject_configs" ("school_id", "examination_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_subject_components_name_key" ON "examination_subject_components" ("examination_subject_config_id", "name");
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_marks_assignments_exam_subject_key" ON "examination_marks_assignments" ("examination_id", "subject_id");
--> statement-breakpoint
CREATE INDEX "examination_marks_assignments_evaluator_idx" ON "examination_marks_assignments" ("school_id", "examination_id", "evaluator_staff_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_marks_submissions_assignment_key" ON "examination_marks_submissions" ("assignment_id");
--> statement-breakpoint
CREATE INDEX "examination_marks_submissions_status_idx" ON "examination_marks_submissions" ("school_id", "status");
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_marks_submission_revisions_key" ON "examination_marks_submission_revisions" ("submission_id", "revision_number");
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_student_subject_results_key" ON "examination_student_subject_results" ("examination_id", "subject_id", "student_enrollment_id");
--> statement-breakpoint
CREATE INDEX "examination_student_subject_results_exam_idx" ON "examination_student_subject_results" ("school_id", "examination_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_publications_exam_version_key" ON "examination_publications" ("examination_id", "version_number");
--> statement-breakpoint
CREATE INDEX "examination_publications_school_exam_idx" ON "examination_publications" ("school_id", "examination_id", "status");