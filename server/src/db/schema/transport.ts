import { index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

import { schools } from "./platform"

export const transportVehicleType = pgEnum("transport_vehicle_type", ["bus", "mini_bus", "van", "other"])

export const transportEntityStatus = pgEnum("transport_entity_status", ["active", "inactive", "archived"])

export const transportScheduleType = pgEnum("transport_schedule_type", ["morning_pickup", "afternoon_drop"])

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
    driverName: text("driver_name"),
    driverMobile: text("driver_mobile"),
    status: transportEntityStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("transport_routes_school_code_key").on(table.schoolId, table.routeCode),
    index("transport_routes_school_status_idx").on(table.schoolId, table.status),
    index("transport_routes_school_vehicle_idx").on(table.schoolId, table.vehicleId),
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