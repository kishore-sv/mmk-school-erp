import { randomBytes } from "node:crypto"

import { and, asc, desc, eq, ilike, ne, or, sql } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import type { Database } from "../../../db"
import {
  schoolAdminAccounts,
  schoolAdminRoleActions,
  schoolAdminRolePermissions,
  schoolAdminRoles,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { assertPasswordPolicy, hashPassword } from "../../platform/auth/password"
import { insertSchoolAudit } from "../audit"
import * as authRepo from "../auth/auth.repository"
import { PERMISSION_ACTIONS, PERMISSION_RESOURCES } from "../authorization/permission-catalog"
import { verifyAdminCreationOtp } from "./admin-creation-otp"
import type {
  AdminListQuery,
  CreateAdminInput,
  CreateRoleInput,
  ResetAdminPasswordInput,
  RoleListQuery,
  UpdateAdminInput,
  UpdateRoleInput,
} from "./admins.schemas"

type RequestMeta = {
  ipAddress: string
  userAgent: string | null
  correlationId: string | null
}

function escapeIlike(value: string): string {
  return value.replaceAll("%", "\\%").replaceAll("_", "\\_")
}

function generateInitialPassword(): string {
  const token = randomBytes(10).toString("base64url")
  return `${token}7z`
}

function normalizePermissionRows(rows: Array<{ resourceKey: string; read: boolean; write: boolean }>) {
  const map = new Map<string, { read: boolean; write: boolean }>()
  for (const row of rows) {
    const read = row.read || row.write
    const write = row.write && read
    map.set(row.resourceKey, { read, write })
  }
  return [...map.entries()].map(([resourceKey, value]) => ({
    resourceKey,
    canRead: value.read,
    canWrite: value.write,
  }))
}

async function replaceRolePermissions(
  tx: Database,
  roleId: string,
  permissions: Array<{ resourceKey: string; read: boolean; write: boolean }>,
  actions: string[],
) {
  await tx.delete(schoolAdminRolePermissions).where(eq(schoolAdminRolePermissions.roleId, roleId))
  await tx.delete(schoolAdminRoleActions).where(eq(schoolAdminRoleActions.roleId, roleId))
  const rows = normalizePermissionRows(permissions).filter((row) => row.canRead || row.canWrite)
  if (rows.length > 0) {
    await tx.insert(schoolAdminRolePermissions).values(
      rows.map((row) => ({
        roleId,
        resourceKey: row.resourceKey,
        canRead: row.canRead,
        canWrite: row.canWrite,
      })),
    )
  }
  if (actions.length > 0) {
    const actionRows = actions.map((actionKey) => {
      const action = PERMISSION_ACTIONS.find((entry) => entry.key === actionKey)
      if (!action) {
        throw new ApiError(400, "VALIDATION_ERROR", `Unknown permission action: ${actionKey}`)
      }
      return { roleId, resourceKey: action.resourceKey, actionKey }
    })
    await tx.insert(schoolAdminRoleActions).values(actionRows)
  }
}

async function bumpAdminsForRole(tx: Database, roleId: string) {
  await tx
    .update(schoolAdminAccounts)
    .set({ permissionsRevision: sql`${schoolAdminAccounts.permissionsRevision} + 1`, updatedAt: new Date() })
    .where(and(eq(schoolAdminAccounts.roleId, roleId), eq(schoolAdminAccounts.isSuperAdmin, false)))
}

export function permissionCatalog() {
  return {
    resources: PERMISSION_RESOURCES,
    actions: PERMISSION_ACTIONS,
  }
}

export async function listAdmins(school: ResolvedSchool, query: AdminListQuery) {
  const db = getDb()
  const filters = [eq(schoolAdminAccounts.schoolId, school.id)]
  if (query.status) {
    filters.push(eq(schoolAdminAccounts.status, query.status))
  }
  if (query.roleId) {
    filters.push(eq(schoolAdminAccounts.roleId, query.roleId))
  }
  if (query.q) {
    const pattern = `%${escapeIlike(query.q)}%`
    filters.push(or(ilike(schoolAdminAccounts.fullName, pattern), ilike(schoolAdminAccounts.email, pattern))!)
  }
  const where = and(...filters)
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(schoolAdminAccounts)
    .where(where)
  const total = countRow?.total ?? 0
  const order =
    query.sort === "name"
      ? query.order === "asc"
        ? asc(schoolAdminAccounts.fullName)
        : desc(schoolAdminAccounts.fullName)
      : query.sort === "email"
        ? query.order === "asc"
          ? asc(schoolAdminAccounts.email)
          : desc(schoolAdminAccounts.email)
        : query.sort === "last_login"
          ? query.order === "asc"
            ? asc(schoolAdminAccounts.lastLoginAt)
            : desc(schoolAdminAccounts.lastLoginAt)
          : query.order === "asc"
            ? asc(schoolAdminAccounts.createdAt)
            : desc(schoolAdminAccounts.createdAt)

  const rows = await db
    .select({
      id: schoolAdminAccounts.id,
      fullName: schoolAdminAccounts.fullName,
      email: schoolAdminAccounts.email,
      phone: schoolAdminAccounts.phone,
      status: schoolAdminAccounts.status,
      mustChangePassword: schoolAdminAccounts.mustChangePassword,
      isSuperAdmin: schoolAdminAccounts.isSuperAdmin,
      lastLoginAt: schoolAdminAccounts.lastLoginAt,
      createdAt: schoolAdminAccounts.createdAt,
      createdByAdminId: schoolAdminAccounts.createdByAdminId,
      roleId: schoolAdminAccounts.roleId,
      roleName: schoolAdminRoles.name,
    })
    .from(schoolAdminAccounts)
    .leftJoin(schoolAdminRoles, eq(schoolAdminAccounts.roleId, schoolAdminRoles.id))
    .where(where)
    .orderBy(order)
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)

  return {
    admins: rows.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      status: row.status,
      mustChangePassword: row.mustChangePassword,
      isSuperAdmin: row.isSuperAdmin,
      mfaEnabled: false,
      lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      createdBy: row.createdByAdminId ? { id: row.createdByAdminId, name: null as string | null } : null,
      role: row.isSuperAdmin
        ? { id: null, name: "Super Admin" }
        : row.roleId
          ? { id: row.roleId, name: row.roleName ?? "Role" }
          : null,
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  }
}

async function loadAdminDetail(schoolId: string, adminId: string) {
  const db = getDb()
  const [row] = await db
    .select({
      id: schoolAdminAccounts.id,
      schoolId: schoolAdminAccounts.schoolId,
      fullName: schoolAdminAccounts.fullName,
      email: schoolAdminAccounts.email,
      phone: schoolAdminAccounts.phone,
      status: schoolAdminAccounts.status,
      mustChangePassword: schoolAdminAccounts.mustChangePassword,
      isSuperAdmin: schoolAdminAccounts.isSuperAdmin,
      lastLoginAt: schoolAdminAccounts.lastLoginAt,
      createdAt: schoolAdminAccounts.createdAt,
      createdByAdminId: schoolAdminAccounts.createdByAdminId,
      roleId: schoolAdminAccounts.roleId,
      roleName: schoolAdminRoles.name,
      passwordHash: schoolAdminAccounts.passwordHash,
    })
    .from(schoolAdminAccounts)
    .leftJoin(schoolAdminRoles, eq(schoolAdminAccounts.roleId, schoolAdminRoles.id))
    .where(and(eq(schoolAdminAccounts.id, adminId), eq(schoolAdminAccounts.schoolId, schoolId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Administrator not found.")
  }
  return row
}

export async function getAdmin(school: ResolvedSchool, adminId: string) {
  const row = await loadAdminDetail(school.id, adminId)
  let permissions: Array<{ resourceKey: string; read: boolean; write: boolean }> = []
  let actions: string[] = []
  if (!row.isSuperAdmin && row.roleId) {
    const db = getDb()
    permissions = await db
      .select({
        resourceKey: schoolAdminRolePermissions.resourceKey,
        read: schoolAdminRolePermissions.canRead,
        write: schoolAdminRolePermissions.canWrite,
      })
      .from(schoolAdminRolePermissions)
      .where(eq(schoolAdminRolePermissions.roleId, row.roleId))
    const actionRows = await db
      .select({ actionKey: schoolAdminRoleActions.actionKey })
      .from(schoolAdminRoleActions)
      .where(eq(schoolAdminRoleActions.roleId, row.roleId))
    actions = actionRows.map((entry) => entry.actionKey)
  }
  return {
    admin: {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      status: row.status,
      mustChangePassword: row.mustChangePassword,
      isSuperAdmin: row.isSuperAdmin,
      mfaEnabled: false,
      lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      role: row.isSuperAdmin ? { id: null, name: "Super Admin" } : { id: row.roleId, name: row.roleName },
      permissions,
      actions,
    },
  }
}

export async function createAdmin(
  school: ResolvedSchool,
  actorId: string,
  input: CreateAdminInput,
  meta: RequestMeta,
) {
  const db = getDb()
  const actor = await authRepo.findAdminById(db, actorId)
  if (actor?.isSuperAdmin) {
    if (!input.otp) {
      throw new ApiError(400, "VALIDATION_ERROR", "Enter the verification code sent to your email.")
    }
    await verifyAdminCreationOtp(school, actorId, input.otp)
  }
  const password = input.initialPassword?.trim() || generateInitialPassword()
  try {
    assertPasswordPolicy(password)
  } catch {
    throw new ApiError(400, "PASSWORD_POLICY", "Use at least 8 characters with a letter and a number.")
  }
  const [role] = await db
    .select()
    .from(schoolAdminRoles)
    .where(and(eq(schoolAdminRoles.id, input.roleId), eq(schoolAdminRoles.schoolId, school.id), eq(schoolAdminRoles.status, "active")))
    .limit(1)
  if (!role) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose an active role.")
  }
  const existing = await authRepo.findAdminByEmail(db, school.id, input.email)
  if (existing) {
    throw new ApiError(409, "DUPLICATE_EMAIL", "An administrator with this email already exists.")
  }
  const passwordHash = await hashPassword(password)
  const admin = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(schoolAdminAccounts)
      .values({
        schoolId: school.id,
        fullName: input.fullName,
        email: input.email,
        phone: input.phone || "",
        passwordHash,
        mustChangePassword: true,
        status: input.status,
        isSuperAdmin: false,
        roleId: input.roleId,
        createdByAdminId: actorId,
      })
      .returning()
    if (!created) {
      throw new ApiError(500, "INTERNAL_ERROR", "The request could not be completed.")
    }
    await insertSchoolAudit(tx as unknown as Database, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school_admin.account.created",
      entityType: "school_admin_account",
      entityId: created.id,
      afterData: { email: created.email, roleId: created.roleId, status: created.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return created
  })
  if (env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console
    console.log(`[school-admin] Initial password for ${admin.email}: ${password}`)
  }
  return {
    admin: {
      id: admin.id,
      fullName: admin.fullName,
      email: admin.email,
    },
    initialPasswordDelivery: "not_sent",
  }
}

export async function updateAdmin(
  school: ResolvedSchool,
  actorId: string,
  adminId: string,
  input: UpdateAdminInput,
  meta: RequestMeta,
) {
  const db = getDb()
  const current = await loadAdminDetail(school.id, adminId)
  if (current.isSuperAdmin) {
    throw new ApiError(403, "FORBIDDEN", "The super administrator account cannot be edited here.")
  }
  if (input.email) {
    const other = await authRepo.findAdminByEmail(db, school.id, input.email)
    if (other && other.id !== adminId) {
      throw new ApiError(409, "DUPLICATE_EMAIL", "An administrator with this email already exists.")
    }
  }
  if (input.roleId) {
    const [role] = await db
      .select({ id: schoolAdminRoles.id })
      .from(schoolAdminRoles)
      .where(and(eq(schoolAdminRoles.id, input.roleId), eq(schoolAdminRoles.schoolId, school.id), eq(schoolAdminRoles.status, "active")))
      .limit(1)
    if (!role) {
      throw new ApiError(400, "VALIDATION_ERROR", "Choose an active role.")
    }
  }
  const [updated] = await db
    .update(schoolAdminAccounts)
    .set({
      fullName: input.fullName ?? current.fullName,
      email: input.email ?? current.email,
      phone: input.phone ?? current.phone,
      roleId: input.roleId ?? current.roleId,
      status: input.status ?? current.status,
      permissionsRevision: sql`${schoolAdminAccounts.permissionsRevision} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(schoolAdminAccounts.id, adminId), eq(schoolAdminAccounts.schoolId, school.id)))
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Administrator not found.")
  }
  if (input.status === "disabled" || input.status === "suspended") {
    await authRepo.revokeAllForAdmin(db, adminId)
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school_admin.account.updated",
    entityType: "school_admin_account",
    entityId: adminId,
    beforeData: {
      fullName: current.fullName,
      email: current.email,
      status: current.status,
      roleId: current.roleId,
    },
    afterData: {
      fullName: updated.fullName,
      email: updated.email,
      status: updated.status,
      roleId: updated.roleId,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { admin: { id: updated.id } }
}

export async function resetAdminPassword(
  school: ResolvedSchool,
  actorId: string,
  adminId: string,
  input: ResetAdminPasswordInput,
  meta: RequestMeta,
) {
  const current = await loadAdminDetail(school.id, adminId)
  if (current.isSuperAdmin && actorId !== adminId) {
    throw new ApiError(403, "FORBIDDEN", "The super administrator password can only be reset by that account.")
  }
  const password = input.initialPassword?.trim() || generateInitialPassword()
  try {
    assertPasswordPolicy(password)
  } catch {
    throw new ApiError(400, "PASSWORD_POLICY", "Use at least 8 characters with a letter and a number.")
  }
  const db = getDb()
  if (current.passwordHash) {
    await authRepo.insertPasswordHistory(db, adminId, current.passwordHash)
  }
  const passwordHash = await hashPassword(password)
  await db
    .update(schoolAdminAccounts)
    .set({
      passwordHash,
      mustChangePassword: true,
      permissionsRevision: sql`${schoolAdminAccounts.permissionsRevision} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(schoolAdminAccounts.id, adminId))
  await authRepo.revokeAllForAdmin(db, adminId)
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school_admin.password_reset",
    entityType: "school_admin_account",
    entityId: adminId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  if (env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console
    console.log(`[school-admin] Reset password for ${current.email}: ${password}`)
  }
  return { initialPasswordDelivery: "not_sent" }
}

export async function listRoles(school: ResolvedSchool, query: RoleListQuery) {
  const db = getDb()
  const filters = [eq(schoolAdminRoles.schoolId, school.id)]
  if (query.status) {
    filters.push(eq(schoolAdminRoles.status, query.status))
  }
  if (query.q) {
    const pattern = `%${escapeIlike(query.q)}%`
    filters.push(or(ilike(schoolAdminRoles.name, pattern), ilike(schoolAdminRoles.description, pattern))!)
  }
  const where = and(...filters)
  const rows = await db
    .select({
      id: schoolAdminRoles.id,
      name: schoolAdminRoles.name,
      description: schoolAdminRoles.description,
      status: schoolAdminRoles.status,
      createdAt: schoolAdminRoles.createdAt,
      assignedCount: sql<number>`(
        SELECT count(*)::int FROM school_admin_accounts a
        WHERE a.role_id = ${schoolAdminRoles.id} AND a.school_id = ${school.id} AND a.is_super_admin = false
      )`,
    })
    .from(schoolAdminRoles)
    .where(where)
    .orderBy(asc(schoolAdminRoles.name))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)

  return { roles: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) }
}

export async function getRole(school: ResolvedSchool, roleId: string) {
  const db = getDb()
  const [role] = await db
    .select()
    .from(schoolAdminRoles)
    .where(and(eq(schoolAdminRoles.id, roleId), eq(schoolAdminRoles.schoolId, school.id)))
    .limit(1)
  if (!role) {
    throw new ApiError(404, "NOT_FOUND", "Role not found.")
  }
  const permissions = await db
    .select({
      resourceKey: schoolAdminRolePermissions.resourceKey,
      read: schoolAdminRolePermissions.canRead,
      write: schoolAdminRolePermissions.canWrite,
    })
    .from(schoolAdminRolePermissions)
    .where(eq(schoolAdminRolePermissions.roleId, roleId))
  const actions = await db
    .select({ actionKey: schoolAdminRoleActions.actionKey })
    .from(schoolAdminRoleActions)
    .where(eq(schoolAdminRoleActions.roleId, roleId))
  return {
    role: {
      id: role.id,
      name: role.name,
      description: role.description,
      status: role.status,
      createdAt: role.createdAt.toISOString(),
      permissions,
      actions: actions.map((row) => row.actionKey),
    },
  }
}

export async function createRole(school: ResolvedSchool, actorId: string, input: CreateRoleInput, meta: RequestMeta) {
  const db = getDb()
  if (input.name.toLowerCase() === "super admin") {
    throw new ApiError(400, "VALIDATION_ERROR", "Reserved role name.")
  }
  const created = await db.transaction(async (tx) => {
    const [role] = await tx
      .insert(schoolAdminRoles)
      .values({
        schoolId: school.id,
        name: input.name,
        description: input.description,
        createdByAdminId: actorId,
      })
      .returning()
    if (!role) {
      throw new ApiError(500, "INTERNAL_ERROR", "The request could not be completed.")
    }
    await replaceRolePermissions(tx, role.id, input.permissions, input.actions)
    await insertSchoolAudit(tx as unknown as Database, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school_admin.role.created",
      entityType: "school_admin_role",
      entityId: role.id,
      afterData: { name: role.name },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return role
  })
  return { role: { id: created.id, name: created.name } }
}

export async function updateRole(
  school: ResolvedSchool,
  actorId: string,
  roleId: string,
  input: UpdateRoleInput,
  meta: RequestMeta,
) {
  const db = getDb()
  const [current] = await db
    .select()
    .from(schoolAdminRoles)
    .where(and(eq(schoolAdminRoles.id, roleId), eq(schoolAdminRoles.schoolId, school.id)))
    .limit(1)
  if (!current) {
    throw new ApiError(404, "NOT_FOUND", "Role not found.")
  }
  if (input.name?.toLowerCase() === "super admin") {
    throw new ApiError(400, "VALIDATION_ERROR", "Reserved role name.")
  }
  await db.transaction(async (tx) => {
    await tx
      .update(schoolAdminRoles)
      .set({
        name: input.name ?? current.name,
        description: input.description ?? current.description,
        status: input.status ?? current.status,
        updatedAt: new Date(),
      })
      .where(eq(schoolAdminRoles.id, roleId))
    if (input.permissions) {
      await replaceRolePermissions(tx, roleId, input.permissions, input.actions ?? [])
    } else if (input.actions) {
      await replaceRolePermissions(
        tx,
        roleId,
        (
          await tx
            .select({
              resourceKey: schoolAdminRolePermissions.resourceKey,
              read: schoolAdminRolePermissions.canRead,
              write: schoolAdminRolePermissions.canWrite,
            })
            .from(schoolAdminRolePermissions)
            .where(eq(schoolAdminRolePermissions.roleId, roleId))
        ).map((row) => ({ resourceKey: row.resourceKey, read: row.read, write: row.write })),
        input.actions,
      )
    }
    await bumpAdminsForRole(tx, roleId)
    await insertSchoolAudit(tx as unknown as Database, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school_admin.role.updated",
      entityType: "school_admin_role",
      entityId: roleId,
      beforeData: { name: current.name, status: current.status },
      afterData: { name: input.name ?? current.name, status: input.status ?? current.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })
  return { role: { id: roleId } }
}

export async function duplicateRole(
  school: ResolvedSchool,
  actorId: string,
  roleId: string,
  meta: RequestMeta,
) {
  const detail = await getRole(school, roleId)
  const suffix = " copy"
  let name = `${detail.role.name}${suffix}`
  const db = getDb()
  let attempt = 1
  while (attempt < 20) {
    const [existing] = await db
      .select({ id: schoolAdminRoles.id })
      .from(schoolAdminRoles)
      .where(and(eq(schoolAdminRoles.schoolId, school.id), eq(schoolAdminRoles.name, name)))
      .limit(1)
    if (!existing) {
      break
    }
    attempt += 1
    name = `${detail.role.name}${suffix} ${attempt}`
  }
  return createRole(
    school,
    actorId,
    {
      name,
      description: detail.role.description,
      permissions: detail.role.permissions.map((row) => ({
        resourceKey: row.resourceKey,
        read: row.read,
        write: row.write,
      })),
      actions: detail.role.actions,
    },
    meta,
  )
}

export async function countSuperAdmins(schoolId: string): Promise<number> {
  const db = getDb()
  const [row] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(schoolAdminAccounts)
    .where(and(eq(schoolAdminAccounts.schoolId, schoolId), eq(schoolAdminAccounts.isSuperAdmin, true), ne(schoolAdminAccounts.status, "disabled")))
  return row?.total ?? 0
}