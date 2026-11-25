CREATE TYPE "school_shift_status" AS ENUM ('active', 'inactive');
--> statement-breakpoint
CREATE TYPE "calendar_entry_kind" AS ENUM ('holiday', 'event');
--> statement-breakpoint
CREATE TABLE "school_shifts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id"),
  "name" text NOT NULL,
  "code" text NOT NULL,
  "start_time" text NOT NULL,
  "end_time" text NOT NULL,
  "description" text,
  "status" "school_shift_status" DEFAULT 'active' NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "school_shifts_school_code_key" ON "school_shifts" ("school_id", "code");
--> statement-breakpoint
CREATE INDEX "school_shifts_school_status_idx" ON "school_shifts" ("school_id", "status");
--> statement-breakpoint
CREATE TABLE "school_working_days" (
  "school_id" uuid NOT NULL REFERENCES "schools"("id"),
  "day_of_week" smallint NOT NULL,
  "is_working" boolean NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "school_working_days_pkey" PRIMARY KEY ("school_id", "day_of_week"),
  CONSTRAINT "school_working_days_dow_check" CHECK ("day_of_week" >= 0 AND "day_of_week" <= 6)
);
--> statement-breakpoint
CREATE TABLE "school_calendar_settings" (
  "school_id" uuid PRIMARY KEY REFERENCES "schools"("id"),
  "use_default_indian_holidays" boolean DEFAULT true NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_calendar_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id"),
  "kind" "calendar_entry_kind" NOT NULL,
  "title" text NOT NULL,
  "description" text,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "start_time" text,
  "end_time" text,
  "all_day" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "school_calendar_entries_school_dates_idx" ON "school_calendar_entries" ("school_id", "start_date");
--> statement-breakpoint
CREATE TABLE "school_calendar_default_overrides" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id"),
  "default_key" text NOT NULL,
  "calendar_year" integer NOT NULL,
  "hidden" boolean DEFAULT false NOT NULL,
  "title" text,
  "description" text,
  "override_date" date,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "school_calendar_default_overrides_school_key_year" ON "school_calendar_default_overrides" ("school_id", "default_key", "calendar_year");