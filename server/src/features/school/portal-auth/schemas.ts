import { z } from "zod"

export const portalRoleSchema = z.enum(["teacher", "student", "parent"])

export const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
  role: portalRoleSchema,
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(1),
  confirmPassword: z.string().optional(),
})

export const selectChildSchema = z.object({
  studentId: z.string().uuid(),
})

export const teacherForgotSchema = z.object({
  email: z.string().trim().email(),
})

export const verifyOtpSchema = z.object({
  email: z.string().trim().email(),
  otp: z.string().trim().length(6),
})

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(1),
  confirmPassword: z.string().min(1),
})