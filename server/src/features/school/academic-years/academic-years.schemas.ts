import { z } from "zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format.")

export const academicYearEditableStatus = ["draft", "upcoming", "active", "completed"] as const

const baseFields = {
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Use letters, numbers, hyphens, or underscores."),
  startDate: isoDate,
  endDate: isoDate,
  admissionStartDate: isoDate.optional(),
  admissionEndDate: isoDate.optional(),
  description: z.string().trim().max(2000).optional(),
  allowOverlap: z.boolean().optional(),
}

export const academicYearCreateSchema = z
  .object({
    ...baseFields,
    status: z.enum(academicYearEditableStatus).optional(),
  })
  .superRefine((body, ctx) => {
    if (body.startDate > body.endDate) {
      ctx.addIssue({ code: "custom", message: "The end date must be on or after the start date.", path: ["endDate"] })
    }
    if (body.admissionStartDate && body.admissionEndDate && body.admissionStartDate > body.admissionEndDate) {
      ctx.addIssue({
        code: "custom",
        message: "Admission end must be on or after admission start.",
        path: ["admissionEndDate"],
      })
    }
  })

export const academicYearUpdateSchema = z
  .object({
    name: baseFields.name.optional(),
    code: baseFields.code.optional(),
    startDate: baseFields.startDate.optional(),
    endDate: baseFields.endDate.optional(),
    admissionStartDate: baseFields.admissionStartDate,
    admissionEndDate: baseFields.admissionEndDate,
    description: baseFields.description,
    allowOverlap: baseFields.allowOverlap,
    status: z.enum(academicYearEditableStatus).optional(),
  })
  .refine(
    (body) => !body.startDate || !body.endDate || body.startDate <= body.endDate,
    { message: "The end date must be on or after the start date.", path: ["endDate"] },
  )
  .refine(
    (body) =>
      !body.admissionStartDate ||
      !body.admissionEndDate ||
      body.admissionStartDate <= body.admissionEndDate,
    { message: "Admission end must be on or after admission start.", path: ["admissionEndDate"] },
  )

export type AcademicYearCreate = z.infer<typeof academicYearCreateSchema>
export type AcademicYearUpdate = z.infer<typeof academicYearUpdateSchema>