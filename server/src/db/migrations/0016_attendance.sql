CREATE TYPE "attendance_day_mode" AS ENUM ('full_day', 'half_day');
--> statement-breakpoint
CREATE TYPE "attendance_record_status" AS ENUM ('present', 'absent', 'late', 'half_day', 'leave', 'excused');
--> statement-breakpoint
CREATE TYPE "attendance_session_kind" AS ENUM ('student_section', 'teacher');
--> statement-breakpoint
CREATE TYPE "attendance_session_status" AS ENUM ('draft', 'submitted');
--> statement-breakpoint
CREATE TABLE "attendance_school_days" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "attendance_date" date NOT NULL,
  "day_mode" "attendance_day_mode" DEFAULT 'full_day' NOT NULL,
  "note" text,
  "updated_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "session_kind" "attendance_session_kind" NOT NULL,
  "section_id" uuid REFERENCES "sections"("id") ON DELETE restrict,
  "attendance_date" date NOT NULL,
  "day_mode" "attendance_day_mode" DEFAULT 'full_day' NOT NULL,
  "status" "attendance_session_status" DEFAULT 'draft' NOT NULL,
  "note" text,
  "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "submitted_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "submitted_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_records" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "session_id" uuid NOT NULL REFERENCES "attendance_sessions"("id") ON DELETE cascade,
  "student_enrollment_id" uuid REFERENCES "student_enrollments"("id") ON DELETE cascade,
  "staff_profile_id" uuid REFERENCES "staff_profiles"("id") ON DELETE cascade,
  "status" "attendance_record_status" DEFAULT 'present' NOT NULL,
  "note" text,
  "marked_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "marked_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_school_days_school_year_date_key" ON "attendance_school_days" ("school_id", "academic_year_id", "attendance_date");
--> statement-breakpoint
CREATE INDEX "attendance_school_days_school_year_idx" ON "attendance_school_days" ("school_id", "academic_year_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_student_section_key" ON "attendance_sessions" ("school_id", "academic_year_id", "attendance_date", "section_id") WHERE "session_kind" = 'student_section';
--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_teacher_day_key" ON "attendance_sessions" ("school_id", "academic_year_id", "attendance_date") WHERE "session_kind" = 'teacher';
--> statement-breakpoint
CREATE INDEX "attendance_sessions_list_idx" ON "attendance_sessions" ("school_id", "academic_year_id", "attendance_date", "session_kind");
--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_records_session_enrollment_key" ON "attendance_records" ("session_id", "student_enrollment_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_records_session_staff_key" ON "attendance_records" ("session_id", "staff_profile_id");
--> statement-breakpoint
CREATE INDEX "attendance_records_session_idx" ON "attendance_records" ("session_id");