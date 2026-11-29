import { z } from "zod"

import { loginSchema, selectChildSchema } from "../school/portal-auth/schemas"

export const schoolCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(63)
  .transform((value) => value.toLowerCase())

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