import { z } from "zod"

const optionalPhone = z
  .string()
  .trim()
  .max(15)
  .regex(/^[0-9+\-\s()]+$/, "Enter a valid phone number.")
  .optional()
  .or(z.literal(""))

const arrivalTime = z.string().trim().min(1, "Arrival time is required.")

const optionalCoord = z
  .number()
  .finite()
  .optional()
  .nullable()

export const routeStopInputSchema = z.object({
  stopName: z.string().trim().min(1).max(200),
  arrivalTime,
  sequence: z.number().int().min(1).max(200),
  landmark: z.string().trim().max(300).optional(),
  latitude: optionalCoord,
  longitude: optionalCoord,
})

export const routeScheduleInputSchema = z.object({
  scheduleType: z.enum(["morning_pickup", "afternoon_drop"]),
  stops: z.array(routeStopInputSchema).min(1, "Each schedule needs at least one stop."),
})

export const vehicleCreateSchema = z.object({
  registrationNumber: z.string().trim().min(2).max(30),
  vehicleName: z.string().trim().max(120).optional(),
  vehicleType: z.enum(["bus", "mini_bus", "van", "other"]),
  seatingCapacity: z.number().int().min(1).max(500),
  description: z.string().trim().max(500).optional(),
  status: z.enum(["active", "inactive"]).default("active"),
})

export const vehicleUpdateSchema = vehicleCreateSchema.partial()

export const vehicleListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  q: z.string().trim().max(100).optional(),
  vehicleType: z.enum(["bus", "mini_bus", "van", "other"]).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  assignment: z.enum(["assigned", "unassigned", "any"]).default("any"),
})

export const routeCreateSchema = z.object({
  routeName: z.string().trim().min(1).max(200),
  routeCode: z.string().trim().min(1).max(40),
  description: z.string().trim().max(500).optional(),
  status: z.enum(["active", "inactive"]).default("active"),
  vehicleId: z.string().uuid().nullable().optional(),
  driverName: z.string().trim().max(120).optional(),
  driverMobile: optionalPhone,
  driverPhotoUploadId: z.string().uuid().optional(),
  schedules: z.array(routeScheduleInputSchema).min(1, "Add at least one trip schedule."),
  allowEqualStopTimes: z.boolean().optional(),
  enableDriverPortalAccount: z.boolean().optional(),
  driverInitialPassword: z.string().min(8).max(128).optional(),
  resetDriverPortalPassword: z.boolean().optional(),
})

export const routeUpdateSchema = z.object({
  routeName: z.string().trim().min(1).max(200).optional(),
  routeCode: z.string().trim().min(1).max(40).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  status: z.enum(["active", "inactive"]).optional(),
  vehicleId: z.string().uuid().nullable().optional(),
  driverName: z.string().trim().max(120).nullable().optional(),
  driverMobile: optionalPhone,
  driverPhotoUploadId: z.string().uuid().nullable().optional(),
  schedules: z.array(routeScheduleInputSchema).min(1).optional(),
  allowEqualStopTimes: z.boolean().optional(),
  enableDriverPortalAccount: z.boolean().optional(),
  driverInitialPassword: z.string().min(8).max(128).optional(),
  resetDriverPortalPassword: z.boolean().optional(),
})

export const trackingTripListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(["scheduled", "ready", "active", "paused", "completed", "interrupted", "cancelled"]).optional(),
  tripDate: z.string().optional(),
  vehicleId: z.string().uuid().optional(),
  driverId: z.string().uuid().optional(),
  routeId: z.string().uuid().optional(),
  scheduleType: z.enum(["morning_pickup", "afternoon_drop"]).optional(),
})

export const tripResolveSchema = z.object({
  resolution: z.enum(["completed", "cancelled"]),
  note: z.string().trim().min(3).max(500),
})

export const driverTripPrepareSchema = z.object({
  scheduleType: z.enum(["morning_pickup", "afternoon_drop"]),
})

export const driverLocationsSchema = z.object({
  locations: z
    .array(
      z.object({
        latitude: z.number(),
        longitude: z.number(),
        accuracyMeters: z.number().nullable().optional(),
        speedMps: z.number().nullable().optional(),
        headingDegrees: z.number().nullable().optional(),
        recordedAt: z.string(),
      }),
    )
    .min(1)
    .max(20),
})

export const routeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  q: z.string().trim().max(100).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  vehicleId: z.string().uuid().optional(),
  scheduleType: z.enum(["morning_pickup", "afternoon_drop", "both", "morning_only", "afternoon_only"]).optional(),
})

export const suggestRouteCodeQuerySchema = z.object({
  routeName: z.string().trim().min(1).max(200),
})

export type VehicleCreate = z.infer<typeof vehicleCreateSchema>
export type VehicleUpdate = z.infer<typeof vehicleUpdateSchema>
export type VehicleListQuery = z.infer<typeof vehicleListQuerySchema>
export type RouteCreate = z.infer<typeof routeCreateSchema>
export type RouteUpdate = z.infer<typeof routeUpdateSchema>
export type RouteListQuery = z.infer<typeof routeListQuerySchema>
export type RouteScheduleInput = z.infer<typeof routeScheduleInputSchema>