import { and, desc, eq, ne } from "drizzle-orm"

import { getDb } from "../../../db"
import { academicYears } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { AcademicYearCreate, AcademicYearUpdate } from "./academic-years.schemas"

type YearRow = typeof academicYears.$inferSelect
type EditableStatus = "draft" | "upcoming" | "active" | "completed"

async function completeOtherActiveYears(
  schoolId: string,
  excludeId: string | null,
  tx: Pick<ReturnType<typeof getDb>, "update">,
) {
  const statusFilter = and(eq(academicYears.schoolId, schoolId), eq(academicYears.status, "active"))
  await tx
    .update(academicYears)
    .set({ status: "completed", updatedAt: new Date() })
    .where(excludeId ? and(statusFilter, ne(academicYears.id, excludeId)) : statusFilter)
}

function assertStatusTransition(current: string, next: EditableStatus) {
  if (current === next) {
    return
  }
  if (current === "archived") {
    throw new ApiError(409, "ACADEMIC_YEAR_LOCKED", "Archived academic years cannot change status.")
  }
  if (current === "completed" && next !== "completed") {
    throw new ApiError(409, "ACADEMIC_YEAR_LOCKED", "Completed academic years cannot change status.")
  }
  if (next === "active" && current !== "draft" && current !== "upcoming" && current !== "active") {
    throw new ApiError(409, "ACADEMIC_YEAR_LOCKED", "Only draft or upcoming academic years can be set active.")
  }
}

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ""
  return trimmed.length > 0 ? trimmed : null
}

function toPublic(row: YearRow) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    startDate: row.startDate,
    endDate: row.endDate,
    admissionStartDate: row.admissionStartDate,
    admissionEndDate: row.admissionEndDate,
    status: row.status,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd
}

async function assertNoOverlap(
  schoolId: string,
  startDate: string,
  endDate: string,
  excludeId: string | null,
  allowOverlap: boolean,
) {
  if (allowOverlap) {
    return
  }
  const db = getDb()
  const rows = await db
    .select({
      id: academicYears.id,
      name: academicYears.name,
      startDate: academicYears.startDate,
      endDate: academicYears.endDate,
    })
    .from(academicYears)
    .where(
      excludeId
        ? and(eq(academicYears.schoolId, schoolId), ne(academicYears.id, excludeId))
        : eq(academicYears.schoolId, schoolId),
    )
  const conflict = rows.find((row) => rangesOverlap(startDate, endDate, row.startDate, row.endDate))
  if (conflict) {
    throw new ApiError(
      409,
      "ACADEMIC_YEAR_OVERLAP",
      `This range overlaps "${conflict.name}". Set allowOverlap to true only when that is intentional.`,
    )
  }
}

async function getForSchool(schoolId: string, id: string): Promise<YearRow> {
  const [row] = await getDb()
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
  }
  return row
}

export async function listAcademicYears(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(academicYears)
    .where(eq(academicYears.schoolId, school.id))
    .orderBy(desc(academicYears.startDate), desc(academicYears.createdAt))
  return rows.map(toPublic)
}

export async function createAcademicYear(
  school: ResolvedSchool,
  actorId: string,
  body: AcademicYearCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertNoOverlap(
    school.id,
    body.startDate,
    body.endDate,
    null,
    body.allowOverlap ?? false,
  )
  const nextStatus = body.status ?? "draft"
  const db = getDb()
  try {
    const [row] = await db.transaction(async (tx) => {
      if (nextStatus === "active") {
        await completeOtherActiveYears(school.id, null, tx)
      }
      return tx
        .insert(academicYears)
        .values({
          schoolId: school.id,
          name: body.name,
          code: body.code,
          startDate: body.startDate,
          endDate: body.endDate,
          admissionStartDate: body.admissionStartDate ?? null,
          admissionEndDate: body.admissionEndDate ?? null,
          status: nextStatus,
          description: blankToNull(body.description),
          createdByAdminId: actorId,
        })
        .returning()
    })
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The academic year could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.academic_year_created",
      entityType: "academic_year",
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
      throw new ApiError(409, "CODE_TAKEN", "That academic year code is already in use for this school.")
    }
    throw error
  }
}

export async function updateAcademicYear(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  body: AcademicYearUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  if (current.status === "completed" || current.status === "archived") {
    throw new ApiError(409, "ACADEMIC_YEAR_LOCKED", "Completed or archived academic years cannot be edited.")
  }
  const requestedStatus = (body.status ?? current.status) as EditableStatus
  assertStatusTransition(current.status, requestedStatus)
  const activeFieldLocks = current.status === "active" && requestedStatus === "active"
  if (activeFieldLocks) {
    if (body.code !== undefined || body.startDate !== undefined || body.endDate !== undefined || body.allowOverlap) {
      throw new ApiError(
        409,
        "ACADEMIC_YEAR_LOCKED",
        "Deactivate the academic year before changing its code or date range.",
      )
    }
  }
  const next = {
    name: body.name ?? current.name,
    code: body.code ?? current.code,
    startDate: body.startDate ?? current.startDate,
    endDate: body.endDate ?? current.endDate,
    admissionStartDate:
      body.admissionStartDate !== undefined ? body.admissionStartDate || null : current.admissionStartDate,
    admissionEndDate:
      body.admissionEndDate !== undefined ? body.admissionEndDate || null : current.admissionEndDate,
    description: body.description !== undefined ? blankToNull(body.description) : current.description,
    status: requestedStatus,
  }
  if (next.admissionStartDate && next.admissionEndDate && next.admissionStartDate > next.admissionEndDate) {
    throw new ApiError(400, "VALIDATION_ERROR", "Admission end must be on or after admission start.")
  }
  if (next.startDate > next.endDate) {
    throw new ApiError(400, "VALIDATION_ERROR", "The end date must be on or after the start date.")
  }
  if (requestedStatus !== "active") {
    await assertNoOverlap(school.id, next.startDate, next.endDate, id, body.allowOverlap ?? false)
  }
  const [row] = await getDb().transaction(async (tx) => {
    if (requestedStatus === "active") {
      await completeOtherActiveYears(school.id, id, tx)
    }
    return tx
      .update(academicYears)
      .set({
        name: next.name,
        code: next.code,
        startDate: next.startDate,
        endDate: next.endDate,
        admissionStartDate: next.admissionStartDate ?? null,
        admissionEndDate: next.admissionEndDate ?? null,
        status: next.status,
        description: next.description,
        updatedAt: new Date(),
      })
      .where(and(eq(academicYears.id, id), eq(academicYears.schoolId, school.id)))
      .returning()
  })
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
  }
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.academic_year_updated",
    entityType: "academic_year",
    entityId: row.id,
    beforeData: toPublic(current),
    afterData: toPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return toPublic(row)
}

export async function activateAcademicYear(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  if (current.status !== "draft" && current.status !== "upcoming") {
    throw new ApiError(409, "ACADEMIC_YEAR_LOCKED", "Only draft or upcoming academic years can be activated.")
  }
  const db = getDb()
  await db.transaction(async (tx) => {
    await tx
      .update(academicYears)
      .set({ status: "completed", updatedAt: new Date() })
      .where(and(eq(academicYears.schoolId, school.id), eq(academicYears.status, "active")))
    await tx
      .update(academicYears)
      .set({ status: "active", updatedAt: new Date() })
      .where(and(eq(academicYears.id, id), eq(academicYears.schoolId, school.id)))
  })
  const row = await getForSchool(school.id, id)
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.academic_year_activated",
    entityType: "academic_year",
    entityId: row.id,
    afterData: toPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return toPublic(row)
}

export async function deactivateAcademicYear(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getForSchool(school.id, id)
  if (current.status !== "active") {
    throw new ApiError(409, "ACADEMIC_YEAR_LOCKED", "Only the active academic year can be deactivated.")
  }
  const db = getDb()
  const [row] = await db
    .update(academicYears)
    .set({ status: "upcoming", updatedAt: new Date() })
    .where(and(eq(academicYears.id, id), eq(academicYears.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.academic_year_deactivated",
    entityType: "academic_year",
    entityId: row.id,
    beforeData: toPublic(current),
    afterData: toPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return toPublic(row)
}

export async function getActiveAcademicYear(schoolId: string) {
  const [row] = await getDb()
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.status, "active")))
    .limit(1)
  return row ? toPublic(row) : null
}