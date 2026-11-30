import { and, asc, eq, ne } from "drizzle-orm"

import { getDb } from "../../../db"
import { academicYears, grades, sections } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { SectionCopyFromYear, SectionCreate, SectionUpdate } from "./sections.schemas"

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
    const { afterClassTeacherAssignmentChange } = await import("../../realtime/chat/chat-hooks")
    afterClassTeacherAssignmentChange({
      schoolId: school.id,
      tenantId: school.tenantId,
      academicYearId: row.academicYearId,
      gradeId: row.gradeId,
      sectionId: row.id,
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

async function resolvePreviousYearId(schoolId: string, targetYearId: string) {
  const db = getDb()
  const all = await db
    .select({ id: academicYears.id, name: academicYears.name, startDate: academicYears.startDate })
    .from(academicYears)
    .where(eq(academicYears.schoolId, schoolId))
    .orderBy(asc(academicYears.startDate))
  const index = all.findIndex((row) => row.id === targetYearId)
  if (index <= 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "There is no earlier academic year to copy from.")
  }
  return all[index - 1]!
}

export async function copySectionsFromPreviousYear(
  school: ResolvedSchool,
  actorId: string,
  body: SectionCopyFromYear,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  const [targetYear] = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, school.id), eq(academicYears.id, body.targetAcademicYearId)))
    .limit(1)
  if (!targetYear) {
    throw new ApiError(404, "NOT_FOUND", "The target academic year was not found.")
  }
  if (targetYear.status === "archived") {
    throw new ApiError(400, "VALIDATION_ERROR", "Cannot copy sections into an archived academic year.")
  }

  let sourceYear: { id: string; name: string }
  if (body.sourceAcademicYearId) {
    const [source] = await db
      .select({ id: academicYears.id, name: academicYears.name })
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, school.id), eq(academicYears.id, body.sourceAcademicYearId)))
      .limit(1)
    if (!source) {
      throw new ApiError(404, "NOT_FOUND", "The source academic year was not found.")
    }
    if (source.id === targetYear.id) {
      throw new ApiError(400, "VALIDATION_ERROR", "Source and target academic years must differ.")
    }
    sourceYear = source
  } else {
    sourceYear = await resolvePreviousYearId(school.id, targetYear.id)
  }

  const sourceSections = await db
    .select()
    .from(sections)
    .where(
      and(
        eq(sections.schoolId, school.id),
        eq(sections.academicYearId, sourceYear.id),
        eq(sections.status, "active"),
      ),
    )

  if (sourceSections.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", `No sections found in ${sourceYear.name}.`)
  }

  const existing = await db
    .select({ gradeId: sections.gradeId, code: sections.code })
    .from(sections)
    .where(and(eq(sections.schoolId, school.id), eq(sections.academicYearId, targetYear.id)))

  const existingKeys = new Set(existing.map((row) => `${row.gradeId}:${row.code.toLowerCase()}`))

  let created = 0
  let skipped = 0

  await db.transaction(async (tx) => {
    for (const section of sourceSections) {
      const key = `${section.gradeId}:${section.code.toLowerCase()}`
      if (existingKeys.has(key)) {
        skipped += 1
        continue
      }
      const [row] = await tx
        .insert(sections)
        .values({
          schoolId: school.id,
          academicYearId: targetYear.id,
          gradeId: section.gradeId,
          name: section.name,
          code: section.code,
          studentCapacity: section.studentCapacity,
          description: section.description,
          status: "active",
        })
        .returning()
      if (row) {
        existingKeys.add(key)
        created += 1
      }
    }

    await insertSchoolAudit(tx as unknown as import("../../../db").Database, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.sections_copied_from_year",
      entityType: "academic_year",
      entityId: targetYear.id,
      afterData: {
        sourceAcademicYearId: sourceYear.id,
        sourceYearName: sourceYear.name,
        created,
        skipped,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })

  return {
    sourceAcademicYearId: sourceYear.id,
    sourceYearName: sourceYear.name,
    targetAcademicYearId: targetYear.id,
    created,
    skipped,
  }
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