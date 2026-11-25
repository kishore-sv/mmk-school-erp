import { and, asc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { subjects } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { SubjectCreate, SubjectUpdate } from "./subjects.schemas"

type Row = typeof subjects.$inferSelect

function toPublic(row: Row) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description,
    category: row.category,
    classification: row.classification,
    maxMarks: row.maxMarks,
    passingMarks: row.passingMarks,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function getForSchool(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(subjects)
    .where(and(eq(subjects.schoolId, schoolId), eq(subjects.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The subject was not found.")
  }
  return row
}

export async function listSubjects(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(subjects)
    .where(eq(subjects.schoolId, school.id))
    .orderBy(asc(subjects.name))
  return rows.map(toPublic)
}

export async function createSubject(
  school: ResolvedSchool,
  actorId: string,
  body: SubjectCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  try {
    const [row] = await db
      .insert(subjects)
      .values({
        schoolId: school.id,
        name: body.name,
        code: body.code,
        description: body.description?.trim() || null,
        category: body.category ?? "other",
        classification: body.classification ?? "theory",
        maxMarks: body.maxMarks ?? null,
        passingMarks: body.passingMarks ?? null,
        status: body.status ?? "active",
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The subject could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.subject_created",
      entityType: "subject",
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
      throw new ApiError(409, "CODE_TAKEN", "That subject code is already in use.")
    }
    throw error
  }
}

export async function updateSubject(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  body: SubjectUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  const next = {
    name: body.name ?? current.name,
    code: body.code ?? current.code,
    description: body.description !== undefined ? body.description?.trim() || null : current.description,
    category: body.category ?? current.category,
    classification: body.classification ?? current.classification,
    maxMarks: body.maxMarks !== undefined ? body.maxMarks ?? null : current.maxMarks,
    passingMarks: body.passingMarks !== undefined ? body.passingMarks ?? null : current.passingMarks,
    status: body.status ?? current.status,
  }
  if (next.maxMarks !== null && next.passingMarks !== null && next.passingMarks > next.maxMarks) {
    throw new ApiError(400, "VALIDATION_ERROR", "Passing marks cannot exceed maximum marks.")
  }
  const db = getDb()
  const [row] = await db
    .update(subjects)
    .set({ ...next, updatedAt: new Date() })
    .where(and(eq(subjects.id, id), eq(subjects.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The subject was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.subject_updated",
    entityType: "subject",
    entityId: row.id,
    beforeData: toPublic(current),
    afterData: toPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return toPublic(row)
}

export async function deleteSubject(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  await getDb()
    .delete(subjects)
    .where(and(eq(subjects.id, id), eq(subjects.schoolId, school.id)))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.subject_deleted",
    entityType: "subject",
    entityId: id,
    beforeData: toPublic(current),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
}