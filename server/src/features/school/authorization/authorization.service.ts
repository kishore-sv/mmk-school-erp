import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  schoolAdminAccounts,
  schoolAdminRoleActions,
  schoolAdminRolePermissions,
  schoolAdminRoles,
} from "../../../db/schema"
import { ApiError } from "../../platform/errors"
import type { ApiRouteRequirement } from "./api-route-permissions"

export type EffectivePermissions = {
  isSuperAdmin: boolean
  roleId: string | null
  roleName: string | null
  revision: number
  pages: Record<string, { read: boolean; write: boolean }>
  actions: Set<string>
}

export async function loadEffectivePermissions(
  schoolId: string,
  adminId: string,
): Promise<EffectivePermissions> {
  const db = getDb()
  const [admin] = await db
    .select({
      id: schoolAdminAccounts.id,
      isSuperAdmin: schoolAdminAccounts.isSuperAdmin,
      roleId: schoolAdminAccounts.roleId,
      revision: schoolAdminAccounts.permissionsRevision,
      roleName: schoolAdminRoles.name,
      roleStatus: schoolAdminRoles.status,
    })
    .from(schoolAdminAccounts)
    .leftJoin(schoolAdminRoles, eq(schoolAdminAccounts.roleId, schoolAdminRoles.id))
    .where(and(eq(schoolAdminAccounts.id, adminId), eq(schoolAdminAccounts.schoolId, schoolId)))
    .limit(1)

  if (!admin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }

  if (admin.isSuperAdmin) {
    return {
      isSuperAdmin: true,
      roleId: null,
      roleName: "Super Admin",
      revision: admin.revision,
      pages: {},
      actions: new Set(),
    }
  }

  if (!admin.roleId || admin.roleStatus !== "active") {
    return {
      isSuperAdmin: false,
      roleId: admin.roleId,
      roleName: admin.roleName,
      revision: admin.revision,
      pages: {},
      actions: new Set(),
    }
  }

  const pageRows = await db
    .select({
      resourceKey: schoolAdminRolePermissions.resourceKey,
      canRead: schoolAdminRolePermissions.canRead,
      canWrite: schoolAdminRolePermissions.canWrite,
    })
    .from(schoolAdminRolePermissions)
    .where(eq(schoolAdminRolePermissions.roleId, admin.roleId))

  const actionRows = await db
    .select({ actionKey: schoolAdminRoleActions.actionKey })
    .from(schoolAdminRoleActions)
    .where(eq(schoolAdminRoleActions.roleId, admin.roleId))

  const pages: EffectivePermissions["pages"] = {}
  for (const row of pageRows) {
    pages[row.resourceKey] = { read: row.canRead, write: row.canWrite }
  }

  return {
    isSuperAdmin: false,
    roleId: admin.roleId,
    roleName: admin.roleName,
    revision: admin.revision,
    pages,
    actions: new Set(actionRows.map((row) => row.actionKey)),
  }
}

function hasResourceRead(permissions: EffectivePermissions, resourceKey: string): boolean {
  return Boolean(permissions.pages[resourceKey]?.read)
}

function hasReadAccess(permissions: EffectivePermissions, requirement: ApiRouteRequirement): boolean {
  if (hasResourceRead(permissions, requirement.resource)) {
    return true
  }
  if (requirement.level !== "read" || !requirement.readAlsoGrantedBy?.length) {
    return false
  }
  return requirement.readAlsoGrantedBy.some((key) => hasResourceRead(permissions, key))
}

export function assertApiAuthorized(permissions: EffectivePermissions, requirement: ApiRouteRequirement | null): void {
  if (permissions.isSuperAdmin) {
    return
  }
  if (!requirement) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this resource.")
  }
  if (!hasReadAccess(permissions, requirement)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this resource.")
  }
  const page = permissions.pages[requirement.resource]
  if (requirement.level === "write" && !page?.write) {
    throw new ApiError(403, "FORBIDDEN", "You do not have permission to change this data.")
  }
  if (requirement.action && !permissions.actions.has(requirement.action)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have permission for this action.")
  }
}

export function permissionsForClient(permissions: EffectivePermissions): {
  isSuperAdmin: boolean
  roleId: string | null
  roleName: string | null
  revision: number
  pages: Record<string, { read: boolean; write: boolean }>
  actions: string[]
} {
  return {
    isSuperAdmin: permissions.isSuperAdmin,
    roleId: permissions.roleId,
    roleName: permissions.roleName,
    revision: permissions.revision,
    pages: permissions.pages,
    actions: [...permissions.actions],
  }
}