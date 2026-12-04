ALTER TYPE "public"."storage_upload_purpose" ADD VALUE IF NOT EXISTS 'homework_attachment';--> statement-breakpoint
ALTER TYPE "public"."actor_kind" ADD VALUE IF NOT EXISTS 'portal_teacher';--> statement-breakpoint
CREATE TYPE "public"."homework_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."homework_actor_kind" AS ENUM('school_admin', 'staff');--> statement-breakpoint
CREATE TABLE "section_homework" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"grade_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"teacher_id" uuid,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"homework_date" date NOT NULL,
	"status" "homework_status" DEFAULT 'draft' NOT NULL,
	"created_by_kind" "homework_actor_kind" NOT NULL,
	"created_by_id" uuid NOT NULL,
	"updated_by_kind" "homework_actor_kind",
	"updated_by_id" uuid,
	"archived_at" timestamp with time zone,
	"archived_by_kind" "homework_actor_kind",
	"archived_by_id" uuid,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "homework_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"homework_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"storage_upload_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "section_homework" ADD CONSTRAINT "section_homework_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_homework" ADD CONSTRAINT "section_homework_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_homework" ADD CONSTRAINT "section_homework_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_homework" ADD CONSTRAINT "section_homework_grade_id_grades_id_fk" FOREIGN KEY ("grade_id") REFERENCES "public"."grades"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_homework" ADD CONSTRAINT "section_homework_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_homework" ADD CONSTRAINT "section_homework_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_homework" ADD CONSTRAINT "section_homework_teacher_id_staff_profiles_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "homework_attachments" ADD CONSTRAINT "homework_attachments_homework_id_section_homework_id_fk" FOREIGN KEY ("homework_id") REFERENCES "public"."section_homework"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "homework_attachments" ADD CONSTRAINT "homework_attachments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "homework_attachments" ADD CONSTRAINT "homework_attachments_storage_upload_id_storage_uploads_id_fk" FOREIGN KEY ("storage_upload_id") REFERENCES "public"."storage_uploads"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "section_homework_scope_date_idx" ON "section_homework" USING btree ("school_id","academic_year_id","section_id","homework_date");--> statement-breakpoint
CREATE INDEX "section_homework_teacher_idx" ON "section_homework" USING btree ("school_id","teacher_id","homework_date");--> statement-breakpoint
CREATE INDEX "section_homework_status_idx" ON "section_homework" USING btree ("school_id","status","homework_date");--> statement-breakpoint
CREATE INDEX "homework_attachments_homework_idx" ON "homework_attachments" USING btree ("homework_id");--> statement-breakpoint
CREATE INDEX "homework_attachments_school_idx" ON "homework_attachments" USING btree ("school_id");