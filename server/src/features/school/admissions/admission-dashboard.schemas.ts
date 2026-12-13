import { z } from "zod"

const uuid = z.string().uuid()
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")

export const admissionDashboardQuerySchema = z.object({
  academicYearId: uuid.optional(),
  gradeId: uuid.optional(),
  fromDate: isoDate.optional(),
  toDate: isoDate.optional(),
  trendGranularity: z.enum(["daily", "weekly", "monthly"]).optional().default("daily"),
})

export const admissionDashboardActivityQuerySchema = z.object({
  academicYearId: uuid.optional(),
  gradeId: uuid.optional(),
  fromDate: isoDate.optional(),
  toDate: isoDate.optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
})