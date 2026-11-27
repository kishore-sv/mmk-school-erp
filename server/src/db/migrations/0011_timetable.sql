CREATE TYPE "timetable_period_type" AS ENUM ('teaching', 'short_break', 'lunch');
--> statement-breakpoint
CREATE TYPE "timetable_period_status" AS ENUM ('active', 'suspended', 'archived');
--> statement-breakpoint
CREATE TYPE "timetable_room_status" AS ENUM ('active', 'archived');
--> statement-breakpoint
CREATE TYPE "timetable_entry_status" AS ENUM ('active', 'archived');
--> statement-breakpoint
CREATE TYPE "timetable_override_kind" AS ENUM ('suspend', 'relocate');
--> statement-breakpoint
CREATE TYPE "timetable_suspension_reason" AS ENUM (
  'teacher_unavailable',
  'classroom_unavailable',
  'school_event',
  'examination',
  'administrative',
  'other'
);
--> statement-breakpoint
CREATE TYPE "timetable_suspension_scope" AS ENUM (
  'occurrence',
  'section_period',
  'teacher_period',
  'room_period',
  'school_period'
);
--> statement-breakpoint
CREATE TABLE "school_rooms" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "code" text NOT NULL,
  "capacity" integer,
  "room_type" text,
  "status" "timetable_room_status" DEFAULT 'active' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "school_rooms_school_code_key" ON "school_rooms" ("school_id", "code");
--> statement-breakpoint
CREATE INDEX "school_rooms_school_status_idx" ON "school_rooms" ("school_id", "status");
--> statement-breakpoint
CREATE TABLE "timetable_bell_settings" (
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "school_start_time" text NOT NULL,
  "teaching_duration_minutes" integer NOT NULL,
  "short_break_minutes" integer NOT NULL,
  "lunch_minutes" integer NOT NULL,
  "teaching_period_count" integer NOT NULL,
  "lunch_after_period" integer NOT NULL,
  "timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_bell_settings_school_year_key" ON "timetable_bell_settings" ("school_id", "academic_year_id");
--> statement-breakpoint
CREATE TABLE "timetable_bell_breaks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "after_teaching_period" integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_bell_breaks_year_period_key" ON "timetable_bell_breaks" ("school_id", "academic_year_id", "after_teaching_period");
--> statement-breakpoint
CREATE TABLE "timetable_periods" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "period_number" integer,
  "label" text NOT NULL,
  "start_time" text NOT NULL,
  "end_time" text NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "period_type" "timetable_period_type" DEFAULT 'teaching' NOT NULL,
  "status" "timetable_period_status" DEFAULT 'active' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "timetable_periods_time_order" CHECK ("end_time" > "start_time")
);
--> statement-breakpoint
CREATE INDEX "timetable_periods_year_idx" ON "timetable_periods" ("school_id", "academic_year_id", "sort_order");
--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_periods_teaching_number_key" ON "timetable_periods" ("school_id", "academic_year_id", "period_number") WHERE "status" <> 'archived' AND "period_number" IS NOT NULL;
--> statement-breakpoint
CREATE TABLE "timetable_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "section_id" uuid NOT NULL REFERENCES "sections"("id"),
  "subject_id" uuid NOT NULL REFERENCES "subjects"("id"),
  "teacher_id" uuid NOT NULL REFERENCES "staff_profiles"("id"),
  "room_id" uuid NOT NULL REFERENCES "school_rooms"("id"),
  "period_id" uuid NOT NULL REFERENCES "timetable_periods"("id"),
  "day_of_week" integer NOT NULL,
  "notes" text,
  "effective_from" date,
  "effective_until" date,
  "status" "timetable_entry_status" DEFAULT 'active' NOT NULL,
  "revision" integer DEFAULT 1 NOT NULL,
  "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id"),
  "updated_by_admin_id" uuid REFERENCES "school_admin_accounts"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "timetable_entries_day_of_week" CHECK ("day_of_week" >= 0 AND "day_of_week" <= 6),
  CONSTRAINT "timetable_entries_effective_range" CHECK ("effective_until" IS NULL OR "effective_from" IS NULL OR "effective_until" >= "effective_from")
);
--> statement-breakpoint
CREATE INDEX "timetable_entries_section_idx" ON "timetable_entries" ("school_id", "academic_year_id", "section_id");
--> statement-breakpoint
CREATE INDEX "timetable_entries_teacher_idx" ON "timetable_entries" ("school_id", "academic_year_id", "teacher_id");
--> statement-breakpoint
CREATE INDEX "timetable_entries_room_idx" ON "timetable_entries" ("school_id", "room_id");
--> statement-breakpoint
CREATE INDEX "timetable_entries_period_idx" ON "timetable_entries" ("school_id", "period_id");
--> statement-breakpoint
CREATE TABLE "timetable_overrides" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "entry_id" uuid NOT NULL REFERENCES "timetable_entries"("id") ON DELETE cascade,
  "occurrence_date" date NOT NULL,
  "kind" "timetable_override_kind" NOT NULL,
  "reason" "timetable_suspension_reason",
  "description" text,
  "scope" "timetable_suspension_scope" DEFAULT 'occurrence' NOT NULL,
  "target_date" date,
  "target_period_id" uuid REFERENCES "timetable_periods"("id"),
  "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "superseded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_overrides_active_kind_key" ON "timetable_overrides" ("entry_id", "occurrence_date", "kind") WHERE "superseded_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "timetable_overrides_entry_idx" ON "timetable_overrides" ("school_id", "entry_id");
--> statement-breakpoint
CREATE INDEX "timetable_overrides_target_idx" ON "timetable_overrides" ("school_id", "target_date");
--> statement-breakpoint
CREATE TABLE "timetable_period_closures" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "period_id" uuid NOT NULL REFERENCES "timetable_periods"("id"),
  "occurrence_date" date NOT NULL,
  "section_id" uuid REFERENCES "sections"("id"),
  "reason" "timetable_suspension_reason" NOT NULL,
  "description" text,
  "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "restored_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "timetable_period_closures_date_idx" ON "timetable_period_closures" ("school_id", "occurrence_date", "period_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_period_closures_schoolwide_key" ON "timetable_period_closures" ("school_id", "period_id", "occurrence_date") WHERE "section_id" IS NULL AND "restored_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_period_closures_section_key" ON "timetable_period_closures" ("school_id", "period_id", "occurrence_date", "section_id") WHERE "section_id" IS NOT NULL AND "restored_at" IS NULL;
--> statement-breakpoint
CREATE TABLE "timetable_holiday_acknowledgements" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "calendar_entry_id" uuid,
  "default_key" text,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "affected_count" integer NOT NULL,
  "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "timetable_holiday_ack_school_idx" ON "timetable_holiday_acknowledgements" ("school_id", "start_date");
