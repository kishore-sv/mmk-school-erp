CREATE TYPE "public"."student_year_end_outcome" AS ENUM('promoted', 'retained', 'completed', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."student_promotion_decision" AS ENUM('pending', 'promoted', 'retained', 'completed', 'leaving_school');--> statement-breakpoint
CREATE TYPE "public"."student_promotion_item_status" AS ENUM('pending', 'ready', 'completed', 'skipped');--> statement-breakpoint
CREATE TYPE "public"."student_promotion_batch_status" AS ENUM('preparing', 'completed', 'failed');--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD COLUMN "year_end_outcome" "student_year_end_outcome";--> statement-breakpoint
CREATE TABLE "student_promotion_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"source_academic_year_id" uuid NOT NULL,
	"destination_academic_year_id" uuid NOT NULL,
	"status" "student_promotion_batch_status" DEFAULT 'preparing' NOT NULL,
	"execute_idempotency_key" text,
	"executed_by_admin_id" uuid,
	"executed_at" timestamp with time zone,
	"failure_message" text,
	"total_students" integer DEFAULT 0 NOT NULL,
	"count_promoted" integer DEFAULT 0 NOT NULL,
	"count_retained" integer DEFAULT 0 NOT NULL,
	"count_completed" integer DEFAULT 0 NOT NULL,
	"count_leaving" integer DEFAULT 0 NOT NULL,
	"count_pending" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "student_promotion_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"batch_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"source_enrollment_id" uuid NOT NULL,
	"decision" "student_promotion_decision" DEFAULT 'pending' NOT NULL,
	"destination_grade_id" uuid,
	"destination_section_id" uuid,
	"destination_roll_number" text,
	"reason" text,
	"item_status" "student_promotion_item_status" DEFAULT 'pending' NOT NULL,
	"validation_errors" jsonb,
	"destination_enrollment_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "student_promotion_batches" ADD CONSTRAINT "student_promotion_batches_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_batches" ADD CONSTRAINT "student_promotion_batches_source_year_fk" FOREIGN KEY ("source_academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_batches" ADD CONSTRAINT "student_promotion_batches_dest_year_fk" FOREIGN KEY ("destination_academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_batches" ADD CONSTRAINT "student_promotion_batches_executed_by_fk" FOREIGN KEY ("executed_by_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_items" ADD CONSTRAINT "student_promotion_items_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_items" ADD CONSTRAINT "student_promotion_items_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."student_promotion_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_items" ADD CONSTRAINT "student_promotion_items_student_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_items" ADD CONSTRAINT "student_promotion_items_source_enrollment_fk" FOREIGN KEY ("source_enrollment_id") REFERENCES "public"."student_enrollments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_items" ADD CONSTRAINT "student_promotion_items_destination_grade_fk" FOREIGN KEY ("destination_grade_id") REFERENCES "public"."grades"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_items" ADD CONSTRAINT "student_promotion_items_destination_section_fk" FOREIGN KEY ("destination_section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_promotion_items" ADD CONSTRAINT "student_promotion_items_destination_enrollment_fk" FOREIGN KEY ("destination_enrollment_id") REFERENCES "public"."student_enrollments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "student_promotion_batches_preparing_pair_key" ON "student_promotion_batches" USING btree ("school_id","source_academic_year_id","destination_academic_year_id") WHERE status = 'preparing';--> statement-breakpoint
CREATE UNIQUE INDEX "student_promotion_batches_idempotency_key" ON "student_promotion_batches" USING btree ("school_id","execute_idempotency_key") WHERE execute_idempotency_key IS NOT NULL;--> statement-breakpoint
CREATE INDEX "student_promotion_batches_school_status_idx" ON "student_promotion_batches" USING btree ("school_id","status","executed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "student_promotion_items_batch_student_key" ON "student_promotion_items" USING btree ("batch_id","student_id");--> statement-breakpoint
CREATE INDEX "student_promotion_items_batch_status_idx" ON "student_promotion_items" USING btree ("batch_id","item_status","decision");