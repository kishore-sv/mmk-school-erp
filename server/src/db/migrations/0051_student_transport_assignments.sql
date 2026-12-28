CREATE TYPE "student_transport_assignment_status" AS ENUM ('active', 'removed');
--> statement-breakpoint
CREATE TABLE "student_transport_assignments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE cascade,
  "student_enrollment_id" uuid NOT NULL REFERENCES "student_enrollments"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "route_id" uuid NOT NULL REFERENCES "transport_routes"("id") ON DELETE restrict,
  "vehicle_id" uuid REFERENCES "transport_vehicles"("id") ON DELETE set null,
  "pickup_stop_id" uuid REFERENCES "transport_route_stops"("id") ON DELETE set null,
  "drop_stop_id" uuid REFERENCES "transport_route_stops"("id") ON DELETE set null,
  "status" "student_transport_assignment_status" DEFAULT 'active' NOT NULL,
  "remarks" text,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
  "assigned_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "removed_at" timestamp with time zone,
  "removed_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "student_transport_assignments_list_idx" ON "student_transport_assignments" ("school_id", "academic_year_id", "status");
--> statement-breakpoint
CREATE INDEX "student_transport_assignments_student_year_idx" ON "student_transport_assignments" ("school_id", "student_id", "academic_year_id");
--> statement-breakpoint
CREATE INDEX "student_transport_assignments_route_idx" ON "student_transport_assignments" ("school_id", "route_id", "status");
--> statement-breakpoint
CREATE UNIQUE INDEX "student_transport_assignments_active_student_year_key" ON "student_transport_assignments" ("school_id", "student_id", "academic_year_id") WHERE status = 'active';