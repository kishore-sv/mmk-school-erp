import { z } from "zod"

import { normalizeEmail } from "../auth/auth.schemas"

const schoolCode = z
  .string({ error: "Enter a school code." })
  .trim()
  .min(2, "Use at least 2 characters for the school code.")
  .max(32, "School code cannot exceed 32 characters.")
  .regex(/^[A-Za-z0-9-]+$/, "Use only letters, numbers, and hyphens in the school code.")
  .transform((value) => value.toUpperCase())

const phone = z
  .string({ error: "Enter a phone number." })
  .trim()
  .min(7, "Enter a phone number with at least 7 digits.")
  .max(20, "Phone number is too long.")

const optionalText = z.string().trim().max(200).optional().or(z.literal(""))

const isoDate = (label: string) =>
  z
    .string({ error: `Choose ${label.toLowerCase()}.` })
    .trim()
    .min(1, `Choose ${label.toLowerCase()}.`)
    .regex(/^\d{4}-\d{2}-\d{2}$/, `Use a valid date for ${label.toLowerCase()} (for example 2026-04-01).`)

const moneyAmount = z
  .string({ error: "Enter the per-student rate." })
  .trim()
  .min(1, "Enter the per-student rate.")
  .regex(/^\d+(\.\d{1,2})?$/, "Enter the rate as a number with up to two decimal places (for example 150 or 99.50).")

const schoolFields = z.object({
  name: z.string({ error: "Enter the school name." }).trim().min(2, "School name must be at least 2 characters.").max(160),
  schoolCode,
  website: z
    .string()
    .trim()
    .max(300)
    .optional()
    .or(z.literal(""))
    .refine((value) => !value || z.string().url().safeParse(value).success, {
      message: "Enter a valid website URL, or leave the field empty.",
    }),
  email: z
    .string({ error: "Enter the school email." })
    .trim()
    .email("Enter a valid school email address.")
    .max(320)
    .transform(normalizeEmail),
  phone,
  schoolType: z.enum(
    ["pre_primary", "primary", "secondary", "higher_secondary", "k12", "other"],
    { error: "Choose a school type." },
  ),
  board: optionalText,
  country: z.string({ error: "Enter the country." }).trim().min(2, "Enter the country.").max(80),
  state: z.string({ error: "Enter the state." }).trim().min(2, "Enter the state or region.").max(80),
  city: z.string({ error: "Enter the city." }).trim().min(2, "Enter the city.").max(80),
  postalCode: z.string({ error: "Enter the postal code." }).trim().min(3, "Enter the postal code.").max(12),
  addressLine1: z.string({ error: "Enter address line 1." }).trim().min(3, "Enter the street address.").max(200),
  addressLine2: optionalText,
  billingModel: z.enum(["per_student", "custom"], { error: "Choose a billing model." }),
  perStudentRate: moneyAmount,
  billingFrequency: z.enum(["monthly", "quarterly", "annual", "custom"], {
    error: "Choose a billing frequency.",
  }),
  subscriptionStart: isoDate("subscription start"),
  subscriptionEnd: isoDate("subscription end"),
  studentLimit: z.number().int().positive().max(100000).optional(),
  commercialNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  adminName: z.string({ error: "Enter the administrator name." }).trim().min(2, "Enter the administrator name.").max(160),
  adminEmail: z
    .string({ error: "Enter the administrator email." })
    .trim()
    .email("Enter a valid administrator email address.")
    .max(320)
    .transform(normalizeEmail),
  adminPhone: phone,
  adminPassword: z.string().max(128).optional().or(z.literal("")),
  adminPasswordConfirm: z.string().max(128).optional().or(z.literal("")),
  featureKeys: z.array(z.string().min(1)).optional(),
})

const dateOrder = (value: { subscriptionEnd: string; subscriptionStart: string }) =>
  value.subscriptionEnd >= value.subscriptionStart

function passwordsMatch(value: { adminPassword?: string; adminPasswordConfirm?: string }, ctx: z.RefinementCtx) {
  const password = value.adminPassword?.trim() ?? ""
  const confirm = value.adminPasswordConfirm?.trim() ?? ""
  if (!password && !confirm) {
    return
  }
  if (password !== confirm) {
    ctx.addIssue({ code: "custom", path: ["adminPasswordConfirm"], message: "The passwords do not match." })
  }
  if (password.length < 8 || password.length > 128 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    ctx.addIssue({
      code: "custom",
      path: ["adminPassword"],
      message: "Use at least 8 characters with a letter and a number.",
    })
  }
}

export const schoolBodySchema = schoolFields.superRefine(passwordsMatch).refine(dateOrder, {
  message: "The subscription end date must be on or after the start date.",
  path: ["subscriptionEnd"],
})

export const schoolUpdateSchema = schoolFields
  .omit({ schoolCode: true })
  .superRefine(passwordsMatch)
  .refine(dateOrder, {
    message: "The subscription end date must be on or after the start date.",
    path: ["subscriptionEnd"],
  })

export const listSchoolsSchema = z.object({
  q: z.string().trim().max(160).optional(),
  status: z.enum(["active", "suspended", "archived"]).optional(),
  subscriptionStatus: z.enum(["scheduled", "active", "ended"]).optional(),
  createdFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid created-from date (YYYY-MM-DD).")
    .optional(),
  createdTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid created-to date (YYYY-MM-DD).").optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
})

export const reasonSchema = z.object({
  reason: z.string().trim().max(500).optional(),
})

export const lifecycleActionSchema = z.object({
  action: z.enum(["suspend", "archive"]),
})

export const lifecycleOtpVerifySchema = z.object({
  action: z.enum(["suspend", "archive"]),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your email."),
})

export const protectedLifecycleSchema = reasonSchema.extend({
  verificationToken: z.string().trim().min(20).max(128),
})

export type SchoolBody = z.infer<typeof schoolBodySchema>
export type SchoolUpdate = z.infer<typeof schoolUpdateSchema>