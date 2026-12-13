import { z } from "zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const applicationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().optional(),
  academicYearId: z.string().uuid().optional(),
  gradeId: z.string().uuid().optional(),
  status: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : undefined)),
  submittedFrom: isoDate.optional(),
  submittedTo: isoDate.optional(),
  history: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
})

export const statusVersionBody = z.object({
  expectedStatusVersion: z.number().int().min(0).optional(),
})

export const acceptApplicationSchema = statusVersionBody
export const startReviewSchema = statusVersionBody

export const rejectApplicationSchema = statusVersionBody.extend({
  reason: z.string().trim().max(2000).optional(),
})

export const reopenApplicationSchema = statusVersionBody

export const requestCorrectionsSchema = statusVersionBody.extend({
  fieldKeys: z.array(z.string().trim().min(1)).default([]),
  documentKeys: z.array(z.string().trim().min(1)).default([]),
  instructions: z.string().trim().min(1).max(5000),
  deadline: isoDate.optional(),
})

export const addAdminNoteSchema = z.object({
  body: z.string().trim().min(1).max(5000),
})

export const documentVerificationSchema = z.object({
  status: z.enum(["pending", "verified", "rejected"]),
})

export const applicantSignupOtpSchema = z.object({
  email: z.string().trim().email().max(320),
})

export const applicantRegisterSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
  otp: z.string().trim().min(4).max(12),
})

export const applicantLoginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
})

export const applicantApplicationBodySchema = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  applicantFirstName: z.string().trim().min(1).max(120),
  applicantLastName: z.string().trim().min(1).max(120),
  dateOfBirth: isoDate,
  gender: z.string().trim().max(32).optional(),
  addressLine1: z.string().trim().max(200).optional(),
  parentFirstName: z.string().trim().max(120).optional(),
  parentLastName: z.string().trim().max(120).optional(),
  parentEmail: z.string().trim().email().max(320).optional(),
  parentPhone: z.string().trim().max(32).optional(),
  previousSchool: z.string().trim().max(200).optional(),
  formData: z.record(z.unknown()).optional(),
})

export const applicantCorrectionPatchSchema = z.object({
  applicantFirstName: z.string().trim().min(1).max(120).optional(),
  applicantLastName: z.string().trim().min(1).max(120).optional(),
  dateOfBirth: isoDate.optional(),
  gender: z.string().trim().max(32).optional(),
  addressLine1: z.string().trim().max(200).optional(),
  parentFirstName: z.string().trim().max(120).optional(),
  parentLastName: z.string().trim().max(120).optional(),
  parentEmail: z.string().trim().email().max(320).optional(),
  parentPhone: z.string().trim().max(32).optional(),
  previousSchool: z.string().trim().max(200).optional(),
  formData: z.record(z.unknown()).optional(),
})