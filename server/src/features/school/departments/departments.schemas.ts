import { z } from "zod"

export const departmentCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().min(1).max(32),
  description: z.string().trim().max(2000).optional(),
  headStaffId: z.string().uuid().nullable().optional(),
})

export const departmentUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  code: z.string().trim().min(1).max(32).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  headStaffId: z.string().uuid().nullable().optional(),
})

export type DepartmentCreate = z.infer<typeof departmentCreateSchema>
export type DepartmentUpdate = z.infer<typeof departmentUpdateSchema>