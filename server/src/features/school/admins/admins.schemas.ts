import { z } from "zod"

import { normalizeEmail } from "../auth/auth.schemas"

const permissionRowSchema = z.object({
  resourceKey: z.string().min(1),
  read: z.boolean(),
  write: z.boolean(),
})

export const adminListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().optional(),
  roleId: z.string().uuid().optional(),
  status: z.enum(["active", "disabled", "suspended", "pending_invitation"]).optional(),
  sort: z.enum(["name", "email", "created", "last_login"]).default("created"),
  order: z.enum(["asc", "desc"]).default("desc"),
})

export const createAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().transform(normalizeEmail),
  phone: z.string().trim().max(20).optional().default(""),
  roleId: z.string().uuid(),
  status: z.enum(["active", "disabled"]).default("active"),
  initialPassword: z.string().min(8).max(128).optional(),
  permissions: z.array(permissionRowSchema).optional(),
  actions: z.array(z.string().min(1)).optional(),
  otp: z
    .string()
    .regex(/^\d{6}$/, "Enter the six-digit verification code.")
    .optional(),
})

export const updateAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().transform(normalizeEmail).optional(),
  phone: z.string().trim().max(20).optional(),
  roleId: z.string().uuid().optional(),
  status: z.enum(["active", "disabled", "suspended"]).optional(),
})

export const roleListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  q: z.string().trim().optional(),
  status: z.enum(["active", "inactive"]).optional(),
})

export const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).default(""),
  permissions: z.array(permissionRowSchema).default([]),
  actions: z.array(z.string().min(1)).default([]),
})

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  permissions: z.array(permissionRowSchema).optional(),
  actions: z.array(z.string().min(1)).optional(),
})

export const resetAdminPasswordSchema = z.object({
  initialPassword: z.string().min(8).max(128).optional(),
})

export type AdminListQuery = z.infer<typeof adminListQuerySchema>
export type CreateAdminInput = z.infer<typeof createAdminSchema>
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>
export type RoleListQuery = z.infer<typeof roleListQuerySchema>
export type CreateRoleInput = z.infer<typeof createRoleSchema>
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>
export type ResetAdminPasswordInput = z.infer<typeof resetAdminPasswordSchema>