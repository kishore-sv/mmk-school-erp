CREATE TYPE "examination_timetable_status" AS ENUM ('draft', 'published', 'revised');
--> statement-breakpoint
CREATE TYPE "examination_hall_ticket_batch_status" AS ENUM ('pending', 'generating', 'ready', 'published', 'outdated');
--> statement-breakpoint
CREATE TYPE "examination_hall_ticket_status" AS ENUM ('pending', 'generated', 'failed', 'outdated');
--> statement-breakpoint
CREATE TABLE "examination_timetable_meta" (
  "examination_id" uuid PRIMARY KEY NOT NULL REFERENCES "examinations"("id") ON DELETE cascade,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "status" "examination_timetable_status" DEFAULT 'draft' NOT NULL,
  "general_instructions" text,
  "published_version_number" integer,
  "last_published_at" timestamp with time zone,
  "last_published_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_timetable_publications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "examination_id" uuid NOT NULL REFERENCES "examinations"("id") ON DELETE cascade,
  "version_number" integer NOT NULL,
  "schedule_snapshot" jsonb NOT NULL,
  "general_instructions" text,
  "published_by_admin_id" uuid NOT NULL REFERENCES "school_admin_accounts"("id") ON DELETE restrict,
  "published_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_timetable_publications_exam_version_key" ON "examination_timetable_publications" ("examination_id", "version_number");
--> statement-breakpoint
CREATE INDEX "examination_timetable_publications_school_exam_idx" ON "examination_timetable_publications" ("school_id", "examination_id");
--> statement-breakpoint
CREATE TABLE "examination_document_pdf_settings" (
  "school_id" uuid PRIMARY KEY NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "show_logo" boolean DEFAULT true NOT NULL,
  "show_student_photo" boolean DEFAULT true NOT NULL,
  "show_address" boolean DEFAULT true NOT NULL,
  "show_contact_details" boolean DEFAULT true NOT NULL,
  "show_signature_area" boolean DEFAULT false NOT NULL,
  "show_seal_area" boolean DEFAULT false NOT NULL,
  "show_examination_instructions" boolean DEFAULT true NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "examination_hall_ticket_batches" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "examination_id" uuid NOT NULL REFERENCES "examinations"("id") ON DELETE cascade,
  "timetable_publication_version" integer NOT NULL,
  "pdf_settings_hash" text NOT NULL,
  "status" "examination_hall_ticket_batch_status" DEFAULT 'pending' NOT NULL,
  "student_count" integer DEFAULT 0 NOT NULL,
  "generated_count" integer DEFAULT 0 NOT NULL,
  "failed_count" integer DEFAULT 0 NOT NULL,
  "published_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "published_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "examination_hall_ticket_batches_school_exam_idx" ON "examination_hall_ticket_batches" ("school_id", "examination_id", "status");
--> statement-breakpoint
CREATE TABLE "examination_hall_tickets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "batch_id" uuid NOT NULL REFERENCES "examination_hall_ticket_batches"("id") ON DELETE cascade,
  "examination_id" uuid NOT NULL REFERENCES "examinations"("id") ON DELETE cascade,
  "student_enrollment_id" uuid NOT NULL REFERENCES "student_enrollments"("id") ON DELETE cascade,
  "status" "examination_hall_ticket_status" DEFAULT 'pending' NOT NULL,
  "pdf_object_key" text,
  "content_hash" text,
  "error_message" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "examination_hall_tickets_batch_enrollment_key" ON "examination_hall_tickets" ("batch_id", "student_enrollment_id");
--> statement-breakpoint
CREATE INDEX "examination_hall_tickets_school_exam_idx" ON "examination_hall_tickets" ("school_id", "examination_id", "status");