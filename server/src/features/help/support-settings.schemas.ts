import { z } from "zod"

import { normalizeEmail } from "../platform/auth/auth.schemas"
import { isValidSupportPhone, normalizeSupportPhone } from "../../lib/support-phone"

const optionalEmail = z
  .string()
  .trim()
  .max(320)
  .optional()
  .or(z.literal(""))
  .refine((value) => !value || z.string().email().safeParse(value).success, {
    message: "Enter a valid email address.",
  })
  .transform((value) => (value ? normalizeEmail(value) : ""))

const optionalPhone = z
  .string()
  .trim()
  .max(24)
  .optional()
  .or(z.literal(""))
  .transform((value, ctx) => {
    if (!value) return ""
    if (!isValidSupportPhone(value)) {
      ctx.addIssue({ code: "custom", message: "Enter a valid phone number." })
      return z.NEVER
    }
    return normalizeSupportPhone(value)
  })

export const supportSettingsUpdateSchema = z
  .object({
    supportEmail: optionalEmail,
    supportPhone: optionalPhone,
    emailEnabled: z.boolean(),
    phoneEnabled: z.boolean(),
    supportAvailability: z.string().trim().max(200).optional().or(z.literal("")),
    supportMessage: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.emailEnabled && !data.supportEmail) {
      ctx.addIssue({
        code: "custom",
        message: "Support email is required when email contact is enabled.",
        path: ["supportEmail"],
      })
    }
    if (data.phoneEnabled && !data.supportPhone) {
      ctx.addIssue({
        code: "custom",
        message: "Support phone is required when phone contact is enabled.",
        path: ["supportPhone"],
      })
    }
  })

export type SupportSettingsUpdate = z.infer<typeof supportSettingsUpdateSchema>