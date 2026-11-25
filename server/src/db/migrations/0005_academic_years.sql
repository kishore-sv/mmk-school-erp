CREATE TYPE "public"."academic_year_status" AS ENUM('draft', 'upcoming', 'active', 'completed', 'archived');--> statement-breakpoint
CREATE TABLE "academic_years" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"admission_start_date" date,
	"admission_end_date" date,
	"status" "academic_year_status" DEFAULT 'draft' NOT NULL,
	"description" text,
	"created_by_admin_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "academic_years" ADD CONSTRAINT "academic_years_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic_years" ADD CONSTRAINT "academic_years_created_by_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "academic_years_school_code_key" ON "academic_years" USING btree ("school_id","code");--> statement-breakpoint
CREATE INDEX "academic_years_school_status_idx" ON "academic_years" USING btree ("school_id","status");--> statement-breakpoint
CREATE INDEX "academic_years_school_dates_idx" ON "academic_years" USING btree ("school_id","start_date");