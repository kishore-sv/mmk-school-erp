import { and, asc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { academicYears, grades, sections } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { SectionCreate, SectionUpdate } from "./sections.schemas"

type Row = typeof sections.$inferSelect

function toPublic(row: Row) {
  return {
    id: row.id,
    academicYearId: row.academicYearId,
    gradeId: row.gradeId,
    name: row.name,
    code: row.code,
    studentCapacity: row.studentCapacity,
    description: row.description,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function assertYearAndGrade(schoolId: string, academicYearId: string, gradeId: string) {
  const db = getDb()
  const [year] = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
  }
  const [grade] = await db
    .select({ id: grades.id })
    .from(grades)
    .where(and(eq(grades.schoolId, schoolId), eq(grades.id, gradeId)))
    .limit(1)
  if (!grade) {
    throw new ApiError(404, "NOT_FOUND", "The grade was not found.")
  }
}

async function getForSchool(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(sections)
    .where(and(eq(sections.schoolId, schoolId), eq(sections.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The section was not found.")
  }
  return row
}

async function assertAcademicYear(schoolId: string, academicYearId: string) {
  const [year] = await getDb()
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
  }
}

export async function listSections(school: ResolvedSchool, academicYearId: string, gradeId?: string) {
  await assertAcademicYear(school.id, academicYearId)
  if (gradeId) {
    await assertYearAndGrade(school.id, academicYearId, gradeId)
  }
  const db = getDb()
  const rows = await db
    .select()
    .from(sections)
    .where(
      gradeId
        ? and(
            eq(sections.schoolId, school.id),
            eq(sections.academicYearId, academicYearId),
            eq(sections.gradeId, gradeId),
          )
        : and(eq(sections.schoolId, school.id), eq(sections.academicYearId, academicYearId)),
    )
    .orderBy(asc(sections.name))
  return rows.map(toPublic)
}

export async function createSection(
  school: ResolvedSchool,
  actorId: string,
  body: SectionCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertYearAndGrade(school.id, body.academicYearId, body.gradeId)
  const db = getDb()
  try {
    const [row] = await db
      .insert(sections)
      .values({
        schoolId: school.id,
        academicYearId: body.academicYearId,
        gradeId: body.gradeId,
        name: body.name,
        code: body.code,
        studentCapacity: body.studentCapacity ?? null,
        description: body.description?.trim() || null,
        status: body.status ?? "active",
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The section could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.section_created",
      entityType: "section",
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
      throw new ApiError(409, "CODE_TAKEN", "That section code already exists for this grade and year.")
    }
    throw error
  }
}

export async function updateSection(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  body: SectionUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  const next = {
    name: body.name ?? current.name,
    code: body.code ?? current.code,
    studentCapacity:
      body.studentCapacity !== undefined ? body.studentCapacity : current.studentCapacity,
    description: body.description !== undefined ? body.description?.trim() || null : current.description,
    status: body.status ?? current.status,
  }
  const db = getDb()
  const [row] = await db
    .update(sections)
    .set({ ...next, updatedAt: new Date() })
    .where(and(eq(sections.id, id), eq(sections.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The section was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.section_updated",
    entityType: "section",
    entityId: row.id,
    beforeData: toPublic(current),
    afterData: toPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return toPublic(row)
}

export async function deleteSection(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  if (current.status === "archived") {
    throw new ApiError(409, "SECTION_LOCKED", "Archived sections cannot be removed.")
  }
  await getDb()
    .delete(sections)
    .where(and(eq(sections.id, id), eq(sections.schoolId, school.id)))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.section_deleted",
    entityType: "section",
    entityId: id,
    beforeData: toPublic(current),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
}