import { and, desc, eq, ilike, or, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { platformAdminAuditLogs, platformAdminUsers } from "../../../db/schema"
import { ApiError } from "../errors"
import type { PlatformAuditListQuery } from "./audit.schemas"
import { redact } from "./audit.repository"

function escapeIlike(value: string): string {
  return value.replaceAll("%", "\\%").replaceAll("_", "\\_")
}

export async function listPlatformAuditEvents(query: PlatformAuditListQuery) {
  const db = getDb()
  const filters = []

  if (query.action) {
    filters.push(ilike(platformAdminAuditLogs.action, `%${escapeIlike(query.action)}%`))
  }
  if (query.entityType) {
    filters.push(ilike(platformAdminAuditLogs.entityType, `%${escapeIlike(query.entityType)}%`))
  }
  if (query.q) {
    const pattern = `%${escapeIlike(query.q)}%`
    filters.push(
      or(
        ilike(platformAdminAuditLogs.action, pattern),
        ilike(platformAdminAuditLogs.entityType, pattern),
        ilike(platformAdminAuditLogs.entityId, pattern),
        ilike(platformAdminAuditLogs.reason, pattern),
      )!,
    )
  }

  const where = filters.length > 0 ? and(...filters) : undefined
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(platformAdminAuditLogs)
    .where(where)
  const total = countRow?.total ?? 0
  const offset = (query.page - 1) * query.pageSize

  const rows = await db
    .select({
      id: platformAdminAuditLogs.id,
      action: platformAdminAuditLogs.action,
      entityType: platformAdminAuditLogs.entityType,
      entityId: platformAdminAuditLogs.entityId,
      beforeData: platformAdminAuditLogs.beforeData,
      afterData: platformAdminAuditLogs.afterData,
      reason: platformAdminAuditLogs.reason,
      ipAddress: platformAdminAuditLogs.ipAddress,
      userAgent: platformAdminAuditLogs.userAgent,
      correlationId: platformAdminAuditLogs.correlationId,
      createdAt: platformAdminAuditLogs.createdAt,
      actorAdminId: platformAdminAuditLogs.actorAdminId,
      actorName: platformAdminUsers.name,
      actorEmail: platformAdminUsers.email,
    })
    .from(platformAdminAuditLogs)
    .leftJoin(platformAdminUsers, eq(platformAdminAuditLogs.actorAdminId, platformAdminUsers.id))
    .where(where)
    .orderBy(desc(platformAdminAuditLogs.createdAt), desc(platformAdminAuditLogs.id))
    .limit(query.pageSize)
    .offset(offset)

  return {
    events: rows.map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      reason: row.reason,
      beforeData: redact(row.beforeData),
      afterData: redact(row.afterData),
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      correlationId: row.correlationId,
      createdAt: row.createdAt.toISOString(),
      actor: row.actorAdminId
        ? {
            id: row.actorAdminId,
            name: row.actorName ?? "Platform administrator",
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

export async function getPlatformAuditEvent(id: string) {
  const [row] = await getDb()
    .select({
      id: platformAdminAuditLogs.id,
      action: platformAdminAuditLogs.action,
      entityType: platformAdminAuditLogs.entityType,
      entityId: platformAdminAuditLogs.entityId,
      beforeData: platformAdminAuditLogs.beforeData,
      afterData: platformAdminAuditLogs.afterData,
      reason: platformAdminAuditLogs.reason,
      ipAddress: platformAdminAuditLogs.ipAddress,
      userAgent: platformAdminAuditLogs.userAgent,
      correlationId: platformAdminAuditLogs.correlationId,
      createdAt: platformAdminAuditLogs.createdAt,
      actorAdminId: platformAdminAuditLogs.actorAdminId,
      actorName: platformAdminUsers.name,
      actorEmail: platformAdminUsers.email,
    })
    .from(platformAdminAuditLogs)
    .leftJoin(platformAdminUsers, eq(platformAdminAuditLogs.actorAdminId, platformAdminUsers.id))
    .where(eq(platformAdminAuditLogs.id, id))
    .limit(1)

  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The audit record was not found.")
  }

  return {
    id: row.id,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    reason: row.reason,
    beforeData: redact(row.beforeData),
    afterData: redact(row.afterData),
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    correlationId: row.correlationId,
    createdAt: row.createdAt.toISOString(),
    actor: row.actorAdminId
      ? {
          id: row.actorAdminId,
          name: row.actorName ?? "Platform administrator",
          email: row.actorEmail ?? "",
        }
      : null,
  }
}