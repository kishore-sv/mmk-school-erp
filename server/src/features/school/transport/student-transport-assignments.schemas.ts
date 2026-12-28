import { z } from "zod"

export const studentTransportListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid().optional(),
  routeId: z.string().uuid().optional(),
  vehicleId: z.string().uuid().optional(),
  assignmentStatus: z.enum(["all", "assigned", "not_assigned"]).default("all"),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["name", "roll", "admission"]).default("roll"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
})

export const studentTransportSummaryQuerySchema = studentTransportListQuerySchema.pick({
  academicYearId: true,
  gradeId: true,
  sectionId: true,
})

export const studentTransportRouteOptionsQuerySchema = z.object({
  routeId: z.string().uuid(),
})

export const studentTransportAssignSchema = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid().optional(),
  studentEnrollmentIds: z.array(z.string().uuid()).min(1).max(200),
  routeId: z.string().uuid(),
  vehicleId: z.string().uuid().nullable().optional(),
  pickupStopId: z.string().uuid().nullable().optional(),
  dropStopId: z.string().uuid().nullable().optional(),
  remarks: z.string().trim().max(500).optional(),
  replaceMode: z.enum(["skip_assigned", "replace_existing"]).default("skip_assigned"),
  confirmReplace: z.boolean().optional(),
})

export const studentTransportUpdateSchema = z.object({
  routeId: z.string().uuid(),
  vehicleId: z.string().uuid().nullable().optional(),
  pickupStopId: z.string().uuid().nullable().optional(),
  dropStopId: z.string().uuid().nullable().optional(),
  remarks: z.string().trim().max(500).nullable().optional(),
})

export const studentTransportBulkRemoveSchema = z.object({
  assignmentIds: z.array(z.string().uuid()).min(1).max(200),
})

export const studentTransportConflictCheckSchema = z.object({
  academicYearId: z.string().uuid(),
  studentEnrollmentIds: z.array(z.string().uuid()).min(1).max(200),
})

export type StudentTransportListQuery = z.infer<typeof studentTransportListQuerySchema>
export type StudentTransportAssign = z.infer<typeof studentTransportAssignSchema>
export type StudentTransportUpdate = z.infer<typeof studentTransportUpdateSchema>