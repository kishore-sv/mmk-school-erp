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

export const linkedStudentInputSchema = z.object({
  studentId: z.string().uuid(),
  relationshipType: z.enum(["father", "mother", "guardian", "grandparent", "other"]),
  isPrimary: z.boolean().optional(),
  isEmergencyContact: z.boolean().optional(),
})

const linkedStudentUpdateSchema = linkedStudentInputSchema.extend({
  relationshipId: z.string().uuid().optional(),
})

function refinePrimaryStudents(body: { linkedStudents?: Array<{ isPrimary?: boolean }> }, ctx: z.RefinementCtx) {
  const links = body.linkedStudents ?? []
  const primaryCount = links.filter((l) => l.isPrimary).length
  if (primaryCount > 1) {
    ctx.addIssue({
      code: "custom",
      message: "Only one primary guardian link is allowed per parent record.",
      path: ["linkedStudents"],
    })
  }
}

function refineParentName(body: { fullName?: string; firstName?: string; lastName?: string }, ctx: z.RefinementCtx) {
  if (body.fullName?.trim()) {
    return
  }
  if (body.firstName?.trim() && body.lastName?.trim()) {
    return
  }
  ctx.addIssue({
    code: "custom",
    message: "Enter the parent's full name.",
    path: ["fullName"],
  })
}

export const parentCreateSchema = z
  .object({
    firstName: z.string().trim().max(80).optional(),
    middleName: z.string().trim().max(80).optional(),
    lastName: z.string().trim().max(80).optional(),
    fullName: z.string().trim().max(120).optional(),
    dateOfBirth: isoDate.optional(),
    gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).optional(),
    photoUploadId: z.string().uuid().optional(),
    phone: phone,
    phoneAlt: optionalPhone,
    email: z.string().trim().email().optional().or(z.literal("")),
    occupation: z.string().trim().max(120).optional(),
    addressLine1: z.string().trim().max(200).optional(),
    addressLine2: z.string().trim().max(200).optional(),
    city: z.string().trim().max(120).optional(),
    state: z.string().trim().max(120).optional(),
    postalCode: z.string().trim().max(32).optional(),
    country: z.string().trim().max(80).optional(),
    linkedStudents: z.array(linkedStudentInputSchema).min(1),
    enablePortalAccount: z.boolean().optional(),
    draftId: z.string().uuid().optional(),
    clientSubmitKey: z.string().trim().min(8).max(128).optional(),
  })
  .superRefine((body, ctx) => {
    refinePrimaryStudents(body, ctx)
    refineParentName(body, ctx)
  })

export const parentUpdateSchema = z
  .object({
    firstName: z.string().trim().max(80).nullable().optional(),
    middleName: z.string().trim().max(80).nullable().optional(),
    lastName: z.string().trim().max(80).nullable().optional(),
    fullName: z.string().trim().max(120).optional(),
    dateOfBirth: isoDate.nullable().optional(),
    gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).nullable().optional(),
    photoUploadId: z.string().uuid().nullable().optional(),
    phone: phone.optional(),
    phoneAlt: optionalPhone.nullable().optional(),
    email: z.string().trim().email().optional().or(z.literal("")).nullable().optional(),
    occupation: z.string().trim().max(120).nullable().optional(),
    addressLine1: z.string().trim().max(200).nullable().optional(),
    addressLine2: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    state: z.string().trim().max(120).nullable().optional(),
    postalCode: z.string().trim().max(32).nullable().optional(),
    country: z.string().trim().max(80).nullable().optional(),
    status: z.enum(["active", "inactive", "archived"]).optional(),
    linkedStudents: z.array(linkedStudentUpdateSchema).optional(),
  })
  .superRefine((body, ctx) => {
    if (body.linkedStudents) {
      refinePrimaryStudents(body, ctx)
    }
  })

export const parentLinkUpdateSchema = z.object({
  relationshipType: z.enum(["father", "mother", "guardian", "grandparent", "other"]).optional(),
  isPrimary: z.boolean().optional(),
  isEmergencyContact: z.boolean().optional(),
})

export const parentDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  sort: z.enum(["name", "created", "parentNumber"]).optional(),
  direction: z.enum(["asc", "desc"]).optional(),
})

export const parentStudentSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  academicYearId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

const parentDraftFields = {
  firstName: z.string().trim().max(80).optional(),
  middleName: z.string().trim().max(80).optional(),
  lastName: z.string().trim().max(80).optional(),
  fullName: z.string().trim().max(120).optional(),
  dateOfBirth: isoDate.optional(),
  gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).optional(),
  photoUploadId: z.string().uuid().optional(),
  phone: optionalPhone,
  phoneAlt: optionalPhone,
  email: z.string().trim().email().optional().or(z.literal("")),
  occupation: z.string().trim().max(120).optional(),
  addressLine1: z.string().trim().max(200).optional(),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  postalCode: z.string().trim().max(32).optional(),
  country: z.string().trim().max(80).optional(),
  linkedStudents: z.array(linkedStudentInputSchema).optional(),
  enablePortalAccount: z.boolean().optional(),
  draftId: z.string().uuid().optional(),
  clientSubmitKey: z.string().trim().min(8).max(128).optional(),
}

export const parentDraftPayloadSchema = z
  .object(parentDraftFields)
  .superRefine((body, ctx) => {
    if (body.linkedStudents) {
      refinePrimaryStudents(body, ctx)
    }
  })

export const parentDraftSaveSchema = z.object({
  payload: parentDraftPayloadSchema,
})

export type ParentCreate = z.infer<typeof parentCreateSchema>
export type ParentUpdate = z.infer<typeof parentUpdateSchema>
export type ParentDirectoryQuery = z.infer<typeof parentDirectoryQuerySchema>
export type ParentDraftPayload = z.infer<typeof parentDraftPayloadSchema>
export type ParentStudentSearchQuery = z.infer<typeof parentStudentSearchQuerySchema>
export type ParentLinkUpdate = z.infer<typeof parentLinkUpdateSchema>
export type LinkedStudentInput = z.infer<typeof linkedStudentInputSchema>