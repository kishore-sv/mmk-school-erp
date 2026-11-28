import { and, asc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { grades } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { compareGrades, inferDisplayOrder } from "./grade-order"
import type { GradeCreate, GradeUpdate } from "./grades.schemas"

type Row = typeof grades.$inferSelect

function toPublic(row: Row) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    displayOrder: row.displayOrder,
    levelCategory: row.levelCategory,
    description: row.description,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function getForSchool(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(grades)
    .where(and(eq(grades.schoolId, schoolId), eq(grades.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The grade was not found.")
  }
  return row
}

export async function listGrades(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(grades)
    .where(eq(grades.schoolId, school.id))
    .orderBy(asc(grades.displayOrder), asc(grades.id))
  return [...rows].sort(compareGrades).map(toPublic)
}

export async function createGrade(
  school: ResolvedSchool,
  actorId: string,
  body: GradeCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  let displayOrder = body.displayOrder ?? 0
  if (displayOrder === 0) {
    const inferred = inferDisplayOrder(body.name, body.code)
    if (inferred != null) {
      displayOrder = inferred
    } else {
      const existing = await db
        .select({ displayOrder: grades.displayOrder })
        .from(grades)
        .where(eq(grades.schoolId, school.id))
      displayOrder = existing.reduce((max, row) => Math.max(max, row.displayOrder), 0) + 1
    }
  }
  try {
    const [row] = await db
      .insert(grades)
      .values({
        schoolId: school.id,
        name: body.name,
        code: body.code,
        displayOrder,
        levelCategory: body.levelCategory ?? "primary",
        description: body.description?.trim() || null,
        status: body.status ?? "active",
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The grade could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.grade_created",
      entityType: "grade",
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
      throw new ApiError(409, "CODE_TAKEN", "That grade code is already in use.")
    }
    throw error
  }
}

export async function updateGrade(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  body: GradeUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  const next = {
    name: body.name ?? current.name,
    code: body.code ?? current.code,
    displayOrder: body.displayOrder ?? current.displayOrder,
    levelCategory: body.levelCategory ?? current.levelCategory,
    description: body.description !== undefined ? body.description?.trim() || null : current.description,
    status: body.status ?? current.status,
  }
  const db = getDb()
  const [row] = await db
    .update(grades)
    .set({ ...next, updatedAt: new Date() })
    .where(and(eq(grades.id, id), eq(grades.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The grade was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.grade_updated",
    entityType: "grade",
    entityId: row.id,
    beforeData: toPublic(current),
    afterData: toPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return toPublic(row)
}