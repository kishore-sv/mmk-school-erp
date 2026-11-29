import { and, asc, eq, sql } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import { feeHeads } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { getFeeHead } from "./fee.context"
import type { feeHeadCreateSchema, feeHeadListQuerySchema, feeHeadUpdateSchema } from "./fee.schemas"

type HeadRow = typeof feeHeads.$inferSelect
type FeeHeadCreate = z.infer<typeof feeHeadCreateSchema>
type FeeHeadUpdate = z.infer<typeof feeHeadUpdateSchema>
type FeeHeadListQuery = z.infer<typeof feeHeadListQuerySchema>

function headPublic(row: HeadRow) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description,
    category: row.category,
    defaultMandatory: row.defaultMandatory,
    defaultRecurrence: row.defaultRecurrence,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listFeeHeads(school: ResolvedSchool, query: FeeHeadListQuery) {
  const filters = [eq(feeHeads.schoolId, school.id)]
  if (query.status) {
    filters.push(eq(feeHeads.status, query.status))
  }
  const offset = (query.page - 1) * query.pageSize
  const rows = await getDb()
    .select()
    .from(feeHeads)
    .where(and(...filters))
    .orderBy(asc(feeHeads.name))
    .limit(query.pageSize)
    .offset(offset)
  const countRows = await getDb()
    .select({ count: sql<number>`count(*)::int` })
    .from(feeHeads)
    .where(and(...filters))
  return {
    heads: rows.map(headPublic),
    total: countRows[0]?.count ?? 0,
    page: query.page,
    pageSize: query.pageSize,
  }
}

export async function getFeeHeadDetail(school: ResolvedSchool, headId: string) {
  const row = await getFeeHead(school.id, headId)
  return { head: headPublic(row) }
}

export async function createFeeHead(
  school: ResolvedSchool,
  actorId: string,
  body: FeeHeadCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  try {
    const [row] = await db
      .insert(feeHeads)
      .values({
        schoolId: school.id,
        name: body.name.trim(),
        code: body.code.trim().toUpperCase(),
        description: body.description?.trim() || null,
        category: body.category ?? "other",
        defaultMandatory: body.defaultMandatory ?? true,
        defaultRecurrence: body.defaultRecurrence ?? "recurring",
        status: body.status ?? "active",
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The fee head could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "fees.head_created",
      entityType: "fee_head",
      entityId: row.id,
      afterData: headPublic(row),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return { head: headPublic(row) }
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    const message = error instanceof Error ? error.message.toLowerCase() : ""
    if (message.includes("unique") || message.includes("duplicate")) {
      throw new ApiError(409, "CODE_TAKEN", "A fee head with this code or name already exists.")
    }
    throw error
  }
}

export async function updateFeeHead(
  school: ResolvedSchool,
  actorId: string,
  headId: string,
  body: FeeHeadUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getFeeHead(school.id, headId)
  const db = getDb()
  const [row] = await db
    .update(feeHeads)
    .set({
      name: body.name?.trim() ?? current.name,
      code: body.code?.trim().toUpperCase() ?? current.code,
      description: body.description !== undefined ? body.description?.trim() || null : current.description,
      category: body.category ?? current.category,
      defaultMandatory: body.defaultMandatory ?? current.defaultMandatory,
      defaultRecurrence: body.defaultRecurrence ?? current.defaultRecurrence,
      status: body.status ?? current.status,
      updatedAt: new Date(),
    })
    .where(and(eq(feeHeads.id, headId), eq(feeHeads.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The fee head was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.head_updated",
    entityType: "fee_head",
    entityId: headId,
    beforeData: headPublic(current),
    afterData: headPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { head: headPublic(row) }
}