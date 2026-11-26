import { z } from "zod"

const phone = z
  .string()
  .trim()
  .min(10)
  .max(15)
  .regex(/^[0-9+\-\s()]+$/, "Enter a valid phone number.")

const optionalPhone = z
  .string()
  .trim()
  .max(15)
  .regex(/^[0-9+\-\s()]+$/, "Enter a valid phone number.")
  .optional()
  .or(z.literal(""))

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")

export const guardianInputSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  relationshipType: z.enum(["father", "mother", "guardian", "grandparent", "other"]),
  phone,
  phoneAlt: optionalPhone,
  email: z.string().trim().email().optional().or(z.literal("")),
  occupation: z.string().trim().max(120).optional(),
  isPrimary: z.boolean().optional(),
  isEmergencyContact: z.boolean().optional(),
  linkParentProfileId: z.string().uuid().optional(),
})

const guardianDraftSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  relationshipType: z.enum(["father", "mother", "guardian", "grandparent", "other"]).optional(),
  phone: optionalPhone,
  phoneAlt: optionalPhone,
  email: z.string().trim().email().optional().or(z.literal("")),
  occupation: z.string().trim().max(120).optional(),
  isPrimary: z.boolean().optional(),
  isEmergencyContact: z.boolean().optional(),
  linkParentProfileId: z.string().uuid().optional(),
})

const studentCreateFields = {
  admissionNumber: z.string().trim().min(1).max(64).optional(),
  firstName: z.string().trim().min(1).max(80),
  middleName: z.string().trim().max(80).optional(),
  lastName: z.string().trim().min(1).max(80),
  dateOfBirth: isoDate,
  gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).optional(),
  bloodGroup: z.string().trim().max(8).optional(),
  photoUploadId: z.string().uuid().optional(),
  nationality: z.string().trim().max(80).optional(),
  motherTongue: z.string().trim().max(80).optional(),
  previousSchool: z.string().trim().max(200).optional(),
  internalNotes: z.string().trim().max(4000).optional(),
  addressLine1: z.string().trim().min(1).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(120),
  state: z.string().trim().min(1).max(120),
  postalCode: z.string().trim().min(1).max(32),
  country: z.string().trim().min(1).max(80),
  casteCategory: z.string().trim().max(80).optional(),
  casteSubcategory: z.string().trim().max(80).optional(),
  community: z.string().trim().max(80).optional(),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
  rollNumber: z.string().trim().min(1).max(32),
  guardians: z.array(guardianInputSchema).min(1),
  enablePortalAccount: z.boolean().optional(),
  draftId: z.string().uuid().optional(),
  clientSubmitKey: z.string().trim().min(8).max(128).optional(),
}

function refinePrimaryGuardians(body: { guardians?: Array<{ isPrimary?: boolean }> }, ctx: z.RefinementCtx) {
  const guardians = body.guardians ?? []
  const primaryCount = guardians.filter((g) => g.isPrimary).length
  if (primaryCount > 1) {
    ctx.addIssue({ code: "custom", message: "Only one primary guardian is allowed.", path: ["guardians"] })
  }
}

export const studentCreateSchema = z.object(studentCreateFields).superRefine(refinePrimaryGuardians)

const studentMutableFields = {
  admissionNumber: z.string().trim().min(1).max(64).nullable().optional(),
  firstName: z.string().trim().min(1).max(80).optional(),
  middleName: z.string().trim().max(80).nullable().optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  dateOfBirth: isoDate.optional(),
  gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).nullable().optional(),
  bloodGroup: z.string().trim().max(8).nullable().optional(),
  photoUploadId: z.string().uuid().nullable().optional(),
  nationality: z.string().trim().max(80).nullable().optional(),
  motherTongue: z.string().trim().max(80).nullable().optional(),
  previousSchool: z.string().trim().max(200).nullable().optional(),
  internalNotes: z.string().trim().max(4000).nullable().optional(),
  addressLine1: z.string().trim().min(1).max(200).optional(),
  addressLine2: z.string().trim().max(200).nullable().optional(),
  city: z.string().trim().min(1).max(120).optional(),
  state: z.string().trim().min(1).max(120).optional(),
  postalCode: z.string().trim().min(1).max(32).optional(),
  country: z.string().trim().min(1).max(80).optional(),
  casteCategory: z.string().trim().max(80).nullable().optional(),
  casteSubcategory: z.string().trim().max(80).nullable().optional(),
  community: z.string().trim().max(80).nullable().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
}

const guardianUpdateInputSchema = guardianInputSchema.extend({
  relationshipId: z.string().uuid().optional(),
})

function refinePlacementBundle(
  body: {
    academicYearId?: string
    gradeId?: string
    sectionId?: string
    rollNumber?: string
  },
  ctx: z.RefinementCtx,
) {
  const fields = [body.academicYearId, body.gradeId, body.sectionId, body.rollNumber]
  const any = fields.some(Boolean)
  const all = fields.every(Boolean)
  if (any && !all) {
    ctx.addIssue({
      code: "custom",
      message: "Choose academic year, grade, section, and roll number together.",
      path: ["rollNumber"],
    })
  }
}

export const studentUpdateSchema = z
  .object({
    ...studentMutableFields,
    academicYearId: z.string().uuid().optional(),
    gradeId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
    rollNumber: z.string().trim().min(1).max(32).optional(),
    guardians: z.array(guardianUpdateInputSchema).min(1).optional(),
  })
  .superRefine((body, ctx) => {
    refinePlacementBundle(body, ctx)
    if (body.guardians) {
      refinePrimaryGuardians(body, ctx)
    }
  })

export const studentDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  academicYearId: z.string().uuid().optional(),
  gradeId: z.string().uuid().optional(),
  sectionId: z.string().uuid().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  sort: z.enum(["name", "created", "roll"]).optional(),
  direction: z.enum(["asc", "desc"]).optional(),
})

export const draftPayloadSchema = z
  .object({
    admissionNumber: studentCreateFields.admissionNumber,
    firstName: studentCreateFields.firstName.optional(),
    middleName: studentCreateFields.middleName,
    lastName: studentCreateFields.lastName.optional(),
    dateOfBirth: studentCreateFields.dateOfBirth.optional(),
    gender: studentCreateFields.gender,
    bloodGroup: studentCreateFields.bloodGroup,
    photoUploadId: studentCreateFields.photoUploadId,
    nationality: studentCreateFields.nationality,
    motherTongue: studentCreateFields.motherTongue,
    previousSchool: studentCreateFields.previousSchool,
    internalNotes: studentCreateFields.internalNotes,
    addressLine1: studentCreateFields.addressLine1.optional(),
    addressLine2: studentCreateFields.addressLine2,
    city: studentCreateFields.city.optional(),
    state: studentCreateFields.state.optional(),
    postalCode: studentCreateFields.postalCode.optional(),
    country: studentCreateFields.country.optional(),
    casteCategory: studentCreateFields.casteCategory,
    casteSubcategory: studentCreateFields.casteSubcategory,
    community: studentCreateFields.community,
    academicYearId: studentCreateFields.academicYearId.optional(),
    gradeId: studentCreateFields.gradeId.optional(),
    sectionId: studentCreateFields.sectionId.optional(),
    rollNumber: studentCreateFields.rollNumber.optional(),
    guardians: z.array(guardianDraftSchema).optional(),
    enablePortalAccount: studentCreateFields.enablePortalAccount,
    draftId: studentCreateFields.draftId,
    clientSubmitKey: studentCreateFields.clientSubmitKey,
  })
  .superRefine(refinePrimaryGuardians)

export const draftSaveSchema = z.object({
  payload: draftPayloadSchema,
})

export type StudentCreate = z.infer<typeof studentCreateSchema>
export type StudentUpdate = z.infer<typeof studentUpdateSchema>
export type StudentDirectoryQuery = z.infer<typeof studentDirectoryQuerySchema>
export type DraftPayload = z.infer<typeof draftPayloadSchema>