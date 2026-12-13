import { z } from "zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")

const studentGender = z.enum(["female", "male", "other", "prefer_not_to_say"])

export const enrollFromApplicationSchema = z.object({
  expectedStatusVersion: z.number().int().min(0),
  clientSubmitKey: z.string().trim().min(8).max(128).optional(),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
  rollNumber: z.string().trim().min(1).max(32),
  admissionNumber: z.string().trim().min(1).max(64).optional(),
  parentProfileId: z.string().uuid(),
  relationshipType: z.enum(["father", "mother", "guardian", "grandparent", "other"]).default("guardian"),
  enableStudentPortal: z.boolean(),
  enableParentPortal: z.boolean(),
  capacityOverride: z.boolean().optional(),
  student: z
    .object({
      firstName: z.string().trim().min(1).max(80).optional(),
      middleName: z.string().trim().max(80).optional(),
      lastName: z.string().trim().min(1).max(80).optional(),
      dateOfBirth: isoDate.optional(),
      gender: studentGender.optional(),
      previousSchool: z.string().trim().max(200).optional(),
      addressLine1: z.string().trim().min(1).max(200).optional(),
      addressLine2: z.string().trim().max(200).optional(),
      city: z.string().trim().min(1).max(120).optional(),
      state: z.string().trim().min(1).max(120).optional(),
      postalCode: z.string().trim().min(1).max(32).optional(),
      country: z.string().trim().min(1).max(80).optional(),
    })
    .optional(),
})

export const sectionPlacementQuerySchema = z.object({
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
})

export const enrollmentActivityQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})