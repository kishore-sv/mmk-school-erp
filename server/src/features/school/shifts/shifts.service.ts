import { and, asc, eq } from "drizzle-orm"

import { formatTime12h } from "../../../lib/time-12h"
import { getDb } from "../../../db"
import { schoolShifts } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { ShiftCreate, ShiftUpdate } from "./shifts.schemas"

type ShiftRow = typeof schoolShifts.$inferSelect

function toPublic(row: ShiftRow) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    startTime: formatTime12h(row.startTime),
    endTime: formatTime12h(row.endTime),
    description: row.description,
    status: row.status,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function getForSchool(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(schoolShifts)
    .where(and(eq(schoolShifts.schoolId, schoolId), eq(schoolShifts.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The shift was not found.")
  }
  return row
}

export async function listShifts(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(schoolShifts)
    .where(eq(schoolShifts.schoolId, school.id))
    .orderBy(asc(schoolShifts.sortOrder), asc(schoolShifts.name))
  return rows.map(toPublic)
}

export async function createShift(
  school: ResolvedSchool,
  actorId: string,
  body: ShiftCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  try {
    const [row] = await db
      .insert(schoolShifts)
      .values({
        schoolId: school.id,
        name: body.name,
        code: body.code,
        startTime: body.startTime,
        endTime: body.endTime,
        description: body.description?.trim() || null,
        status: body.status ?? "active",
        sortOrder: body.sortOrder ?? 0,
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The shift could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.shift_created",
      entityType: "school_shift",
      entityId: row.id,
      afterData: toPublic(row),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return toPublic(row)
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    const message = error instanceof Error ? error.message.toLowerCase() : ""
    if (message.includes("duplicate") || message.includes("unique")) {
      throw new ApiError(409, "CODE_TAKEN", "That shift code is already in use for this school.")
    }
    throw error
  }
}

export async function updateShift(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  body: ShiftUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  const next = {
    name: body.name ?? current.name,
    code: body.code ?? current.code,
    startTime: body.startTime ?? current.startTime,
    endTime: body.endTime ?? current.endTime,
    description: body.description !== undefined ? body.description?.trim() || null : current.description,
    status: body.status ?? current.status,
    sortOrder: body.sortOrder ?? current.sortOrder,
  }
  if (next.startTime >= next.endTime) {
    throw new ApiError(400, "VALIDATION_ERROR", "End time must be after start time.")
  }
  const db = getDb()
  const [row] = await db
    .update(schoolShifts)
    .set({ ...next, updatedAt: new Date() })
    .where(and(eq(schoolShifts.id, id), eq(schoolShifts.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The shift was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.shift_updated",
    entityType: "school_shift",
    entityId: row.id,
    beforeData: toPublic(current),
    afterData: toPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return toPublic(row)
}

export async function deleteShift(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  await getDb()
    .delete(schoolShifts)
    .where(and(eq(schoolShifts.id, id), eq(schoolShifts.schoolId, school.id)))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.shift_deleted",
    entityType: "school_shift",
    entityId: id,
    beforeData: toPublic(current),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
}