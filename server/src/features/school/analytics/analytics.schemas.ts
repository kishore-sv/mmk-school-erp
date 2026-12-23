import { z } from "zod"

const uuid = z.string().uuid()
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")

export const analyticsQuerySchema = z.object({
  academicYearId: uuid,
  gradeId: uuid.optional(),
  sectionId: uuid.optional(),
  fromDate: isoDate.optional(),
  toDate: isoDate.optional(),
})

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>