import { z } from "zod"

const code = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Use letters, numbers, hyphens, or underscores.")

export const sectionCreateSchema = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  code,
  studentCapacity: z.number().int().min(1).max(500).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
})

export const sectionUpdateSchema = sectionCreateSchema
  .omit({ academicYearId: true, gradeId: true })
  .partial()
  .extend({
    studentCapacity: z.number().int().min(1).max(500).nullable().optional(),
  })

export const sectionListQuerySchema = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid().optional(),
})

export const sectionCopyFromYearSchema = z.object({
  targetAcademicYearId: z.string().uuid(),
  sourceAcademicYearId: z.string().uuid().optional(),
})

export type SectionCreate = z.infer<typeof sectionCreateSchema>
export type SectionCopyFromYear = z.infer<typeof sectionCopyFromYearSchema>
export type SectionUpdate = z.infer<typeof sectionUpdateSchema>