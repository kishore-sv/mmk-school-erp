import { z } from "zod"

const code = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Use letters, numbers, hyphens, or underscores.")

export const gradeCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code,
  displayOrder: z.number().int().min(0).max(9999).optional(),
  levelCategory: z
    .enum(["pre_primary", "primary", "upper_primary", "secondary", "higher_secondary", "other"])
    .optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
})

export const gradeUpdateSchema = gradeCreateSchema.partial()

export type GradeCreate = z.infer<typeof gradeCreateSchema>
export type GradeUpdate = z.infer<typeof gradeUpdateSchema>