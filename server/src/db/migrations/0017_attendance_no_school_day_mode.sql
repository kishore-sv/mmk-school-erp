ALTER TABLE "attendance_sessions" DROP COLUMN IF EXISTS "day_mode";
--> statement-breakpoint
DROP TABLE IF EXISTS "attendance_school_days";
--> statement-breakpoint
DROP TYPE IF EXISTS "attendance_day_mode";