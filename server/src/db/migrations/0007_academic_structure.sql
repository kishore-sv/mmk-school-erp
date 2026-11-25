CREATE TYPE "grade_level_category" AS ENUM (
  'pre_primary',
  'primary',
  'upper_primary',
  'secondary',
  'higher_secondary',
  'other'
);
--> statement-breakpoint
CREATE TYPE "academic_entity_status" AS ENUM ('active', 'inactive', 'archived');
--> statement-breakpoint
CREATE TYPE "subject_category" AS ENUM (
  'language',
  'mathematics',
  'science',
  'social_science',
  'computer_studies',
  'arts',
  'physical_education',
  'other'
);
--> statement-breakpoint
CREATE TYPE "subject_classification" AS ENUM ('theory', 'practical', 'both');
--> statement-breakpoint
CREATE TABLE "grades" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id"),
  "name" text NOT NULL,
  "code" text NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "level_category" "grade_level_category" DEFAULT 'primary' NOT NULL,
  "description" text,
  "status" "academic_entity_status" DEFAULT 'active' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "grades_school_code_key" ON "grades" ("school_id", "code");
--> statement-breakpoint
CREATE INDEX "grades_school_order_idx" ON "grades" ("school_id", "display_order");
--> statement-breakpoint
CREATE TABLE "sections" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id"),
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id"),
  "grade_id" uuid NOT NULL REFERENCES "grades"("id"),
  "name" text NOT NULL,
  "code" text NOT NULL,
  "student_capacity" integer,
  "description" text,
  "status" "academic_entity_status" DEFAULT 'active' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "sections_school_year_grade_code_key" ON "sections" ("school_id", "academic_year_id", "grade_id", "code");
--> statement-breakpoint
CREATE INDEX "sections_school_year_idx" ON "sections" ("school_id", "academic_year_id");
--> statement-breakpoint
CREATE TABLE "subjects" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id"),
  "name" text NOT NULL,
  "code" text NOT NULL,
  "description" text,
  "category" "subject_category" DEFAULT 'other' NOT NULL,
  "classification" "subject_classification" DEFAULT 'theory' NOT NULL,
  "max_marks" integer,
  "passing_marks" integer,
  "status" "academic_entity_status" DEFAULT 'active' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_school_code_key" ON "subjects" ("school_id", "code");
--> statement-breakpoint
CREATE TABLE "school_grading_settings" (
  "school_id" uuid PRIMARY KEY REFERENCES "schools"("id"),
  "pass_percentage" numeric(5, 2) DEFAULT 35 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grading_scale_bands" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id"),
  "label" text NOT NULL,
  "min_percentage" numeric(5, 2) NOT NULL,
  "max_percentage" numeric(5, 2) NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "grading_scale_bands_school_label_key" ON "grading_scale_bands" ("school_id", "label");