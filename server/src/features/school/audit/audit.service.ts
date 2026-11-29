import { and, desc, eq, ilike, or, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { schoolAdminAccounts, schoolAdminAuditLogs } from "../../../db/schema"
import { redact } from "../../platform/audit/audit.repository"
import { ApiError } from "../../platform/errors"
import type { AuditListQuery } from "./audit.schemas"

function escapeIlike(value: string): string {
  return value.replaceAll("%", "\\%").replaceAll("_", "\\_")
}

export async function listAuditEvents(school: ResolvedSchool, query: AuditListQuery) {
  const db = getDb()
  const filters = [eq(schoolAdminAuditLogs.schoolId, school.id)]

  if (query.action) {
    filters.push(ilike(schoolAdminAuditLogs.action, `%${escapeIlike(query.action)}%`))
  }
  if (query.entityType) {
    filters.push(ilike(schoolAdminAuditLogs.entityType, `%${escapeIlike(query.entityType)}%`))
  }
  if (query.q) {
    const pattern = `%${escapeIlike(query.q)}%`
    filters.push(
      or(
        ilike(schoolAdminAuditLogs.action, pattern),
        ilike(schoolAdminAuditLogs.entityType, pattern),
        ilike(schoolAdminAuditLogs.entityId, pattern),
      )!,
    )
  }

  const where = and(...filters)
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(schoolAdminAuditLogs)
    .where(where)
  const total = countRow?.total ?? 0
  const offset = (query.page - 1) * query.pageSize

  const rows = await db
    .select({
      id: schoolAdminAuditLogs.id,
      action: schoolAdminAuditLogs.action,
      entityType: schoolAdminAuditLogs.entityType,
      entityId: schoolAdminAuditLogs.entityId,
      beforeData: schoolAdminAuditLogs.beforeData,
      afterData: schoolAdminAuditLogs.afterData,
      ipAddress: schoolAdminAuditLogs.ipAddress,
      userAgent: schoolAdminAuditLogs.userAgent,
      correlationId: schoolAdminAuditLogs.correlationId,
      createdAt: schoolAdminAuditLogs.createdAt,
      actorAdminId: schoolAdminAuditLogs.actorAdminId,
      actorName: schoolAdminAccounts.fullName,
      actorEmail: schoolAdminAccounts.email,
    })
    .from(schoolAdminAuditLogs)
    .leftJoin(schoolAdminAccounts, eq(schoolAdminAuditLogs.actorAdminId, schoolAdminAccounts.id))
    .where(where)
    .orderBy(desc(schoolAdminAuditLogs.createdAt), desc(schoolAdminAuditLogs.id))
    .limit(query.pageSize)
    .offset(offset)

  return {
    events: rows.map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      beforeData: redact(row.beforeData),
      afterData: redact(row.afterData),
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      correlationId: row.correlationId,
      createdAt: row.createdAt.toISOString(),
      actor: row.actorAdminId
        ? {
            id: row.actorAdminId,
            name: row.actorName ?? "School administrator",
            email: row.actorEmail ?? "",
          }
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

export async function getAuditEvent(school: ResolvedSchool, id: string) {
  const [row] = await getDb()
    .select({
      id: schoolAdminAuditLogs.id,
      action: schoolAdminAuditLogs.action,
      entityType: schoolAdminAuditLogs.entityType,
      entityId: schoolAdminAuditLogs.entityId,
      beforeData: schoolAdminAuditLogs.beforeData,
      afterData: schoolAdminAuditLogs.afterData,
      ipAddress: schoolAdminAuditLogs.ipAddress,
      userAgent: schoolAdminAuditLogs.userAgent,
      correlationId: schoolAdminAuditLogs.correlationId,
      createdAt: schoolAdminAuditLogs.createdAt,
      actorAdminId: schoolAdminAuditLogs.actorAdminId,
      actorName: schoolAdminAccounts.fullName,
      actorEmail: schoolAdminAccounts.email,
    })
    .from(schoolAdminAuditLogs)
    .leftJoin(schoolAdminAccounts, eq(schoolAdminAuditLogs.actorAdminId, schoolAdminAccounts.id))
    .where(and(eq(schoolAdminAuditLogs.schoolId, school.id), eq(schoolAdminAuditLogs.id, id)))
    .limit(1)

  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The audit record was not found.")
  }

  return {
    id: row.id,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    beforeData: redact(row.beforeData),
    afterData: redact(row.afterData),
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    correlationId: row.correlationId,
    createdAt: row.createdAt.toISOString(),
    actor: row.actorAdminId
      ? {
          id: row.actorAdminId,
          name: row.actorName ?? "School administrator",
          email: row.actorEmail ?? "",
        }
      : null,
  }
}