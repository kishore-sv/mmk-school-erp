import { z } from "zod"

import { studentDirectoryQuerySchema } from "../students/students.schemas"
import { teacherDirectoryQuerySchema } from "../teachers/teachers.schemas"
import { parentDirectoryQuerySchema } from "../parents/parents.schemas"

export const importConfirmSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(128),
  importValidRowsOnly: z.boolean().default(true),
})

export const importBatchQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const exportFormatSchema = z.enum(["csv", "xlsx"])

const columnsSchema = z.array(z.string().trim().min(1).max(80)).min(1).max(80)

export const studentExportRequestSchema = z.object({
  filters: studentDirectoryQuerySchema.omit({ page: true, pageSize: true }).partial(),
  columns: columnsSchema,
  format: exportFormatSchema.default("xlsx"),
})

export const teacherExportRequestSchema = z.object({
  filters: teacherDirectoryQuerySchema.omit({ page: true, pageSize: true }).partial(),
  columns: columnsSchema,
  format: exportFormatSchema.default("xlsx"),
})

export const parentExportFiltersSchema = parentDirectoryQuerySchema
  .omit({ page: true, pageSize: true })
  .extend({
    academicYearId: z.string().uuid().optional(),
    gradeId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
    relationshipType: z.enum(["father", "mother", "guardian", "grandparent", "other"]).optional(),
  })
  .partial()

export const parentExportRequestSchema = z.object({
  filters: parentExportFiltersSchema.default({}),
  columns: columnsSchema,
  format: exportFormatSchema.default("xlsx"),
})

export const exportCountSchema = z.object({
  filters: z.record(z.string(), z.unknown()).optional(),
})