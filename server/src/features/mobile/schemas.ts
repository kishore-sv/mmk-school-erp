import { z } from "zod"

import {
  changePasswordSchema,
  loginSchema,
  resetPasswordSchema,
  selectChildSchema,
  teacherForgotSchema,
  verifyOtpSchema,
} from "../school/portal-auth/schemas"

function normalizeSchoolCode(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.\s]+$/g, "")
    .replace(/\s+/g, "")
}

export const schoolCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(63)
  .transform(normalizeSchoolCode)
  .refine((value) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value), {
    message: "Enter a valid school code.",
  })

export const mobileLoginSchema = loginSchema.extend({
  schoolCode: schoolCodeSchema,
})

export const mobileRefreshSchema = z.object({
  schoolCode: schoolCodeSchema,
  refreshToken: z.string().min(1),
})

export const mobileLogoutSchema = z.object({
  schoolCode: schoolCodeSchema,
  refreshToken: z.string().min(1),
})

export const mobileSelectChildSchema = selectChildSchema.extend({
  schoolCode: schoolCodeSchema,
})

export const mobileChangePasswordSchema = changePasswordSchema

export const mobileTeacherForgotSchema = teacherForgotSchema.extend({
  schoolCode: schoolCodeSchema,
})

export const mobileVerifyOtpSchema = verifyOtpSchema.extend({
  schoolCode: schoolCodeSchema,
})

export const mobileResetPasswordSchema = resetPasswordSchema.extend({
  schoolCode: schoolCodeSchema,
  resetToken: z.string().min(1),
})