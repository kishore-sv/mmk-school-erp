import { z } from "zod"

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD for homework dates.")

export const homeworkListQuerySchema = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
  date: dateString,
  includeArchived: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
})

export const homeworkDailyQuerySchema = z.object({
  date: dateString.optional(),
})

export const homeworkTeacherDailyQuerySchema = homeworkListQuerySchema.omit({ includeArchived: true })

export const homeworkCreateSchema = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  teacherId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(8000),
  homeworkDate: dateString,
  status: z.enum(["draft", "published"]).optional(),
})

export const homeworkUpdateSchema = z
  .object({
    subjectId: z.string().uuid().optional(),
    teacherId: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().min(1).max(8000).optional(),
    homeworkDate: dateString.optional(),
    status: z.enum(["draft", "published"]).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Provide at least one field to update.")

export const homeworkSectionSubjectsQuerySchema = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
})

export const homeworkAttachmentIntentSchema = z.object({
  displayName: z.string().trim().min(1).max(200),
  contentType: z.enum([
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
  ]),
  contentLength: z.number().int().min(1).max(8_000_000),
})

export type HomeworkCreate = z.infer<typeof homeworkCreateSchema>
export type HomeworkUpdate = z.infer<typeof homeworkUpdateSchema>