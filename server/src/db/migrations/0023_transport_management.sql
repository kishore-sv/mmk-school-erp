CREATE TYPE "public"."transport_vehicle_type" AS ENUM('bus', 'mini_bus', 'van', 'other');--> statement-breakpoint
CREATE TYPE "public"."transport_entity_status" AS ENUM('active', 'inactive', 'archived');--> statement-breakpoint
CREATE TYPE "public"."transport_schedule_type" AS ENUM('morning_pickup', 'afternoon_drop');--> statement-breakpoint
CREATE TABLE "transport_vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"registration_number" text NOT NULL,
	"vehicle_name" text,
	"vehicle_type" "transport_vehicle_type" NOT NULL,
	"seating_capacity" integer NOT NULL,
	"description" text,
	"status" "transport_entity_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);--> statement-breakpoint
CREATE TABLE "transport_routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"route_code" text NOT NULL,
	"route_name" text NOT NULL,
	"description" text,
	"vehicle_id" uuid,
	"driver_name" text,
	"driver_mobile" text,
	"status" "transport_entity_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);--> statement-breakpoint
CREATE TABLE "transport_route_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"route_id" uuid NOT NULL,
	"schedule_type" "transport_schedule_type" NOT NULL,
	"status" "transport_entity_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "transport_route_stops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"schedule_id" uuid NOT NULL,
	"stop_name" text NOT NULL,
	"landmark" text,
	"arrival_time" text NOT NULL,
	"sequence" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "transport_vehicles" ADD CONSTRAINT "transport_vehicles_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_vehicle_id_transport_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."transport_vehicles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_route_schedules" ADD CONSTRAINT "transport_route_schedules_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_route_schedules" ADD CONSTRAINT "transport_route_schedules_route_id_transport_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_route_stops" ADD CONSTRAINT "transport_route_stops_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_route_stops" ADD CONSTRAINT "transport_route_stops_schedule_id_transport_route_schedules_id_fk" FOREIGN KEY ("schedule_id") REFERENCES "public"."transport_route_schedules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "transport_vehicles_school_registration_key" ON "transport_vehicles" USING btree ("school_id","registration_number");--> statement-breakpoint
CREATE INDEX "transport_vehicles_school_status_idx" ON "transport_vehicles" USING btree ("school_id","status");--> statement-breakpoint
CREATE INDEX "transport_vehicles_school_type_idx" ON "transport_vehicles" USING btree ("school_id","vehicle_type");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_routes_school_code_key" ON "transport_routes" USING btree ("school_id","route_code");--> statement-breakpoint
CREATE INDEX "transport_routes_school_status_idx" ON "transport_routes" USING btree ("school_id","status");--> statement-breakpoint
CREATE INDEX "transport_routes_school_vehicle_idx" ON "transport_routes" USING btree ("school_id","vehicle_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_route_schedules_route_type_key" ON "transport_route_schedules" USING btree ("route_id","schedule_type");--> statement-breakpoint
CREATE INDEX "transport_route_schedules_school_route_idx" ON "transport_route_schedules" USING btree ("school_id","route_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_route_stops_schedule_sequence_key" ON "transport_route_stops" USING btree ("schedule_id","sequence");--> statement-breakpoint
CREATE INDEX "transport_route_stops_school_schedule_idx" ON "transport_route_stops" USING btree ("school_id","schedule_id");--> statement-breakpoint
CREATE INDEX "transport_route_stops_schedule_seq_idx" ON "transport_route_stops" USING btree ("schedule_id","sequence");