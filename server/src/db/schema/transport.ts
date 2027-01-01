import { sql } from "drizzle-orm"
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import { academicYears, schoolAdminAccounts, schools, studentAccountStatus, studentEnrollments, students } from "./platform"

export const transportVehicleType = pgEnum("transport_vehicle_type", ["bus", "mini_bus", "van", "other"])

export const transportEntityStatus = pgEnum("transport_entity_status", ["active", "inactive", "archived"])

export const transportScheduleType = pgEnum("transport_schedule_type", ["morning_pickup", "afternoon_drop"])

export const studentTransportAssignmentStatus = pgEnum("student_transport_assignment_status", [
  "active",
  "removed",
])

export const transportTripStatus = pgEnum("transport_trip_status", [
  "scheduled",
  "ready",
  "active",
  "paused",
  "completed",
  "interrupted",
  "cancelled",
])

export const transportTripStopEventType = pgEnum("transport_trip_stop_event_type", [
  "approaching",
  "arrived",
  "departed",
  "skipped",
  "manual",
])

export const transportDrivers = pgTable(
  "transport_drivers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mobile: text("mobile").notNull(),
    photoObjectKey: text("photo_object_key"),
    status: transportEntityStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("transport_drivers_school_mobile_key")
      .on(table.schoolId, table.mobile)
      .where(sql`status != 'archived'`),
    index("transport_drivers_school_status_idx").on(table.schoolId, table.status),
  ],
)

export const driverAccounts = pgTable(
  "driver_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => transportDrivers.id, { onDelete: "cascade" }),
    loginUsername: text("login_username").notNull(),
    passwordHash: text("password_hash").notNull(),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    status: studentAccountStatus("status").notNull().default("active"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    provisionedAt: timestamp("provisioned_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("driver_accounts_driver_key").on(table.driverId),
    uniqueIndex("driver_accounts_school_username_key").on(table.schoolId, table.loginUsername),
  ],
)

export const transportVehicles = pgTable(
  "transport_vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    registrationNumber: text("registration_number").notNull(),
    vehicleName: text("vehicle_name"),
    vehicleType: transportVehicleType("vehicle_type").notNull(),
    seatingCapacity: integer("seating_capacity").notNull(),
    description: text("description"),
    status: transportEntityStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("transport_vehicles_school_registration_key").on(table.schoolId, table.registrationNumber),
    index("transport_vehicles_school_status_idx").on(table.schoolId, table.status),
    index("transport_vehicles_school_type_idx").on(table.schoolId, table.vehicleType),
  ],
)

export const transportRoutes = pgTable(
  "transport_routes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    routeCode: text("route_code").notNull(),
    routeName: text("route_name").notNull(),
    description: text("description"),
    vehicleId: uuid("vehicle_id").references(() => transportVehicles.id, { onDelete: "set null" }),
    driverId: uuid("driver_id").references(() => transportDrivers.id, { onDelete: "set null" }),
    driverName: text("driver_name"),
    driverMobile: text("driver_mobile"),
    driverPhotoObjectKey: text("driver_photo_object_key"),
    status: transportEntityStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("transport_routes_school_code_key").on(table.schoolId, table.routeCode),
    index("transport_routes_school_status_idx").on(table.schoolId, table.status),
    index("transport_routes_school_vehicle_idx").on(table.schoolId, table.vehicleId),
    index("transport_routes_school_driver_idx").on(table.schoolId, table.driverId),
  ],
)

export const transportRouteSchedules = pgTable(
  "transport_route_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    routeId: uuid("route_id")
      .notNull()
      .references(() => transportRoutes.id, { onDelete: "cascade" }),
    scheduleType: transportScheduleType("schedule_type").notNull(),
    status: transportEntityStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("transport_route_schedules_route_type_key").on(table.routeId, table.scheduleType),
    index("transport_route_schedules_school_route_idx").on(table.schoolId, table.routeId),
  ],
)

export const transportRouteStops = pgTable(
  "transport_route_stops",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => transportRouteSchedules.id, { onDelete: "cascade" }),
    stopName: text("stop_name").notNull(),
    landmark: text("landmark"),
    arrivalTime: text("arrival_time").notNull(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    sequence: integer("sequence").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("transport_route_stops_schedule_sequence_key").on(table.scheduleId, table.sequence),
    index("transport_route_stops_school_schedule_idx").on(table.schoolId, table.scheduleId),
    index("transport_route_stops_schedule_seq_idx").on(table.scheduleId, table.sequence),
  ],
)

export const studentTransportAssignments = pgTable(
  "student_transport_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    studentEnrollmentId: uuid("student_enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    routeId: uuid("route_id")
      .notNull()
      .references(() => transportRoutes.id, { onDelete: "restrict" }),
    vehicleId: uuid("vehicle_id").references(() => transportVehicles.id, { onDelete: "set null" }),
    pickupStopId: uuid("pickup_stop_id").references(() => transportRouteStops.id, { onDelete: "set null" }),
    dropStopId: uuid("drop_stop_id").references(() => transportRouteStops.id, { onDelete: "set null" }),
    status: studentTransportAssignmentStatus("status").notNull().default("active"),
    remarks: text("remarks"),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    assignedByAdminId: uuid("assigned_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    removedByAdminId: uuid("removed_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("student_transport_assignments_list_idx").on(table.schoolId, table.academicYearId, table.status),
    index("student_transport_assignments_student_year_idx").on(
      table.schoolId,
      table.studentId,
      table.academicYearId,
    ),
    index("student_transport_assignments_route_idx").on(table.schoolId, table.routeId, table.status),
    uniqueIndex("student_transport_assignments_active_student_year_key")
      .on(table.schoolId, table.studentId, table.academicYearId)
      .where(sql`status = 'active'`),
  ],
)

export const transportTrips = pgTable(
  "transport_trips",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => transportDrivers.id, { onDelete: "restrict" }),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => transportVehicles.id, { onDelete: "restrict" }),
    routeId: uuid("route_id")
      .notNull()
      .references(() => transportRoutes.id, { onDelete: "restrict" }),
    scheduleType: transportScheduleType("schedule_type").notNull(),
    tripDate: date("trip_date").notNull(),
    status: transportTripStatus("status").notNull().default("scheduled"),
    interruptReason: text("interrupt_reason"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    lastGpsAt: timestamp("last_gps_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("transport_trips_school_date_status_idx").on(table.schoolId, table.tripDate, table.status),
    index("transport_trips_vehicle_date_idx").on(table.schoolId, table.vehicleId, table.tripDate),
    index("transport_trips_driver_date_idx").on(table.schoolId, table.driverId, table.tripDate),
    uniqueIndex("transport_trips_active_vehicle_key")
      .on(table.schoolId, table.vehicleId)
      .where(sql`status IN ('active', 'paused')`),
    uniqueIndex("transport_trips_ready_driver_schedule_date_key")
      .on(table.schoolId, table.driverId, table.scheduleType, table.tripDate)
      .where(sql`status IN ('ready', 'active', 'paused')`),
  ],
)

export const transportTripStatusEvents = pgTable(
  "transport_trip_status_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => transportTrips.id, { onDelete: "cascade" }),
    fromStatus: transportTripStatus("from_status"),
    toStatus: transportTripStatus("to_status").notNull(),
    note: text("note"),
    actorAdminId: uuid("actor_admin_id").references(() => schoolAdminAccounts.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("transport_trip_status_events_trip_idx").on(table.tripId, table.createdAt)],
)

export const transportTripStopEvents = pgTable(
  "transport_trip_stop_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => transportTrips.id, { onDelete: "cascade" }),
    stopId: uuid("stop_id")
      .notNull()
      .references(() => transportRouteStops.id, { onDelete: "restrict" }),
    eventType: transportTripStopEventType("event_type").notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    actorAdminId: uuid("actor_admin_id").references(() => schoolAdminAccounts.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("transport_trip_stop_events_trip_idx").on(table.tripId, table.recordedAt),
    uniqueIndex("transport_trip_stop_events_trip_stop_type_key").on(table.tripId, table.stopId, table.eventType),
  ],
)

export const transportLocationSamples = pgTable(
  "transport_location_samples",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => transportTrips.id, { onDelete: "cascade" }),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    accuracyMeters: doublePrecision("accuracy_meters"),
    speedMps: doublePrecision("speed_mps"),
    headingDegrees: doublePrecision("heading_degrees"),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
    lowAccuracy: boolean("low_accuracy").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("transport_location_samples_trip_recorded_idx").on(table.tripId, table.recordedAt)],
)

export const transportAdminTripActions = pgTable(
  "transport_admin_trip_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => transportTrips.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    payload: text("payload"),
    adminAccountId: uuid("admin_account_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("transport_admin_trip_actions_trip_idx").on(table.tripId, table.createdAt)],
)