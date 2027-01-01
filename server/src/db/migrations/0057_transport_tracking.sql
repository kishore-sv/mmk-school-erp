ALTER TYPE "portal_role" ADD VALUE IF NOT EXISTS 'driver';--> statement-breakpoint
CREATE TABLE "transport_drivers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"mobile" text NOT NULL,
	"photo_object_key" text,
	"status" "transport_entity_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);--> statement-breakpoint
ALTER TABLE "transport_drivers" ADD CONSTRAINT "transport_drivers_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "transport_drivers_school_mobile_key" ON "transport_drivers" ("school_id","mobile") WHERE status != 'archived';--> statement-breakpoint
CREATE INDEX "transport_drivers_school_status_idx" ON "transport_drivers" ("school_id","status");--> statement-breakpoint
CREATE TABLE "driver_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"login_username" text NOT NULL,
	"password_hash" text NOT NULL,
	"must_change_password" boolean DEFAULT true NOT NULL,
	"status" "student_account_status" DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp with time zone,
	"provisioned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "driver_accounts" ADD CONSTRAINT "driver_accounts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "driver_accounts" ADD CONSTRAINT "driver_accounts_driver_id_transport_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."transport_drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "driver_accounts_driver_key" ON "driver_accounts" ("driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "driver_accounts_school_username_key" ON "driver_accounts" ("school_id","login_username");--> statement-breakpoint
ALTER TABLE "transport_routes" ADD COLUMN "driver_id" uuid;--> statement-breakpoint
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_driver_id_transport_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."transport_drivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transport_routes_school_driver_idx" ON "transport_routes" ("school_id","driver_id");--> statement-breakpoint
ALTER TABLE "transport_route_stops" ADD COLUMN "latitude" double precision;--> statement-breakpoint
ALTER TABLE "transport_route_stops" ADD COLUMN "longitude" double precision;--> statement-breakpoint
ALTER TABLE "portal_sessions" ADD COLUMN "driver_account_id" uuid;--> statement-breakpoint
ALTER TABLE "portal_sessions" ADD CONSTRAINT "portal_sessions_driver_account_id_driver_accounts_id_fk" FOREIGN KEY ("driver_account_id") REFERENCES "public"."driver_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TYPE "transport_trip_status" AS ENUM ('scheduled', 'ready', 'active', 'paused', 'completed', 'interrupted', 'cancelled');--> statement-breakpoint
CREATE TYPE "transport_trip_stop_event_type" AS ENUM ('approaching', 'arrived', 'departed', 'skipped', 'manual');--> statement-breakpoint
CREATE TABLE "transport_trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"route_id" uuid NOT NULL,
	"schedule_type" "transport_schedule_type" NOT NULL,
	"trip_date" date NOT NULL,
	"status" "transport_trip_status" DEFAULT 'scheduled' NOT NULL,
	"interrupt_reason" text,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"last_gps_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "transport_trips" ADD CONSTRAINT "transport_trips_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_trips" ADD CONSTRAINT "transport_trips_driver_id_transport_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."transport_drivers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_trips" ADD CONSTRAINT "transport_trips_vehicle_id_transport_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."transport_vehicles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_trips" ADD CONSTRAINT "transport_trips_route_id_transport_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transport_trips_school_date_status_idx" ON "transport_trips" ("school_id","trip_date","status");--> statement-breakpoint
CREATE INDEX "transport_trips_vehicle_date_idx" ON "transport_trips" ("school_id","vehicle_id","trip_date");--> statement-breakpoint
CREATE INDEX "transport_trips_driver_date_idx" ON "transport_trips" ("school_id","driver_id","trip_date");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_trips_active_vehicle_key" ON "transport_trips" ("school_id","vehicle_id") WHERE status IN ('active', 'paused');--> statement-breakpoint
CREATE UNIQUE INDEX "transport_trips_ready_driver_schedule_date_key" ON "transport_trips" ("school_id","driver_id","schedule_type","trip_date") WHERE status IN ('ready', 'active', 'paused');--> statement-breakpoint
CREATE TABLE "transport_trip_status_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"trip_id" uuid NOT NULL,
	"from_status" "transport_trip_status",
	"to_status" "transport_trip_status" NOT NULL,
	"note" text,
	"actor_admin_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "transport_trip_status_events" ADD CONSTRAINT "transport_trip_status_events_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_trip_status_events" ADD CONSTRAINT "transport_trip_status_events_trip_id_transport_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."transport_trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_trip_status_events" ADD CONSTRAINT "transport_trip_status_events_actor_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("actor_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transport_trip_status_events_trip_idx" ON "transport_trip_status_events" ("trip_id","created_at");--> statement-breakpoint
CREATE TABLE "transport_trip_stop_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"trip_id" uuid NOT NULL,
	"stop_id" uuid NOT NULL,
	"event_type" "transport_trip_stop_event_type" NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"latitude" double precision,
	"longitude" double precision,
	"actor_admin_id" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "transport_trip_stop_events" ADD CONSTRAINT "transport_trip_stop_events_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_trip_stop_events" ADD CONSTRAINT "transport_trip_stop_events_trip_id_transport_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."transport_trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_trip_stop_events" ADD CONSTRAINT "transport_trip_stop_events_stop_id_transport_route_stops_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."transport_route_stops"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_trip_stop_events" ADD CONSTRAINT "transport_trip_stop_events_actor_admin_id_school_admin_accounts_id_fk" FOREIGN KEY ("actor_admin_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transport_trip_stop_events_trip_idx" ON "transport_trip_stop_events" ("trip_id","recorded_at");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_trip_stop_events_trip_stop_type_key" ON "transport_trip_stop_events" ("trip_id","stop_id","event_type");--> statement-breakpoint
CREATE TABLE "transport_location_samples" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"trip_id" uuid NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"accuracy_meters" double precision,
	"speed_mps" double precision,
	"heading_degrees" double precision,
	"recorded_at" timestamp with time zone NOT NULL,
	"low_accuracy" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "transport_location_samples" ADD CONSTRAINT "transport_location_samples_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_location_samples" ADD CONSTRAINT "transport_location_samples_trip_id_transport_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."transport_trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transport_location_samples_trip_recorded_idx" ON "transport_location_samples" ("trip_id","recorded_at");--> statement-breakpoint
CREATE TABLE "transport_admin_trip_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"trip_id" uuid NOT NULL,
	"action" text NOT NULL,
	"payload" text,
	"admin_account_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "transport_admin_trip_actions" ADD CONSTRAINT "transport_admin_trip_actions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_admin_trip_actions" ADD CONSTRAINT "transport_admin_trip_actions_trip_id_transport_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."transport_trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_admin_trip_actions" ADD CONSTRAINT "transport_admin_trip_actions_admin_account_id_school_admin_accounts_id_fk" FOREIGN KEY ("admin_account_id") REFERENCES "public"."school_admin_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transport_admin_trip_actions_trip_idx" ON "transport_admin_trip_actions" ("trip_id","created_at");--> statement-breakpoint
INSERT INTO "transport_drivers" ("id", "school_id", "name", "mobile", "photo_object_key", "status", "created_at", "updated_at")
SELECT DISTINCT ON (r.school_id, trim(r.driver_mobile))
  gen_random_uuid(),
  r.school_id,
  COALESCE(NULLIF(trim(r.driver_name), ''), 'Driver'),
  trim(r.driver_mobile),
  r.driver_photo_object_key,
  'active',
  now(),
  now()
FROM transport_routes r
WHERE r.driver_mobile IS NOT NULL AND trim(r.driver_mobile) <> ''
ORDER BY r.school_id, trim(r.driver_mobile), r.updated_at DESC;--> statement-breakpoint
UPDATE transport_routes r
SET driver_id = d.id
FROM transport_drivers d
WHERE r.school_id = d.school_id AND trim(r.driver_mobile) = d.mobile AND r.driver_id IS NULL;