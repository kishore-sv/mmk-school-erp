import { z } from "zod"

export const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().max(128).default(""),
    newPassword: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.confirmPassword !== undefined && value.newPassword !== value.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        message: "The passwords do not match.",
        path: ["confirmPassword"],
      })
    }
  })

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(320),
})

export const verifyOtpSchema = z.object({
  email: z.string().trim().email().max(320),
  otp: z.string().regex(/^\d{6}$/),
})

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
})

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}
