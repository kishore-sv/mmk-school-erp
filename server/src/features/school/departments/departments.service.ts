import { and, asc, count, eq, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { schoolDepartments, staffProfiles } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { mapKnownRequestError } from "../../../lib/map-request-error"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { DepartmentCreate, DepartmentUpdate } from "./departments.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

function toPublic(row: typeof schoolDepartments.$inferSelect, teacherCount: number) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description,
    headStaffId: row.headStaffId,
    status: row.status,
    teacherCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function getDepartment(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(schoolDepartments)
    .where(and(eq(schoolDepartments.schoolId, schoolId), eq(schoolDepartments.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The department was not found.")
  }
  return row
}

async function assertHeadStaff(schoolId: string, headStaffId: string | null | undefined) {
  if (!headStaffId) {
    return
  }
  const [staff] = await getDb()
    .select({ id: staffProfiles.id })
    .from(staffProfiles)
    .where(
      and(
        eq(staffProfiles.schoolId, schoolId),
        eq(staffProfiles.id, headStaffId),
        eq(staffProfiles.status, "active"),
        eq(staffProfiles.employmentStatus, "active"),
      ),
    )
    .limit(1)
  if (!staff) {
    throw new ApiError(400, "VALIDATION_ERROR", "The department head must be an active teacher at this school.")
  }
}

async function teacherCountForDepartment(schoolId: string, departmentId: string) {
  const [row] = await getDb()
    .select({ total: count() })
    .from(staffProfiles)
    .where(
      and(
        eq(staffProfiles.schoolId, schoolId),
        eq(staffProfiles.departmentId, departmentId),
        eq(staffProfiles.status, "active"),
      ),
    )
  return Number(row?.total ?? 0)
}

export async function listDepartments(school: ResolvedSchool) {
  const db = getDb()
  const rows = await db
    .select()
    .from(schoolDepartments)
    .where(eq(schoolDepartments.schoolId, school.id))
    .orderBy(asc(schoolDepartments.name))

  const counts = await db
    .select({
      departmentId: staffProfiles.departmentId,
      total: count(),
    })
    .from(staffProfiles)
    .where(
      and(eq(staffProfiles.schoolId, school.id), eq(staffProfiles.status, "active"), sql`${staffProfiles.departmentId} is not null`),
    )
    .groupBy(staffProfiles.departmentId)

  const countMap = new Map(counts.map((c) => [c.departmentId!, Number(c.total)]))

  return {
    departments: rows.map((row) => toPublic(row, countMap.get(row.id) ?? 0)),
  }
}

export async function createDepartment(
  school: ResolvedSchool,
  adminId: string,
  body: DepartmentCreate,
  meta: Meta,
) {
  await assertHeadStaff(school.id, body.headStaffId)
  const db = getDb()
  try {
    const [row] = await db
      .insert(schoolDepartments)
      .values({
        schoolId: school.id,
        name: body.name.trim(),
        code: body.code.trim(),
        description: body.description?.trim() || null,
        headStaffId: body.headStaffId ?? null,
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The department could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "school.department_created",
      entityType: "school_department",
      entityId: row.id,
      afterData: { name: row.name, code: row.code },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return toPublic(row, 0)
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    const mapped = mapKnownRequestError(error)
    if (mapped) {
      throw mapped
    }
    throw error
  }
}

export async function updateDepartment(
  school: ResolvedSchool,
  adminId: string,
  id: string,
  body: DepartmentUpdate,
  meta: Meta,
) {
  const current = await getDepartment(school.id, id)
  if (current.status === "archived") {
    throw new ApiError(409, "DEPARTMENT_ARCHIVED", "Archived departments cannot be edited.")
  }
  const headStaffId = body.headStaffId !== undefined ? body.headStaffId : current.headStaffId
  await assertHeadStaff(school.id, headStaffId)
  const next = {
    name: body.name?.trim() ?? current.name,
    code: body.code?.trim() ?? current.code,
    description: body.description !== undefined ? body.description?.trim() || null : current.description,
    headStaffId,
  }
  const db = getDb()
  try {
    const [row] = await db
      .update(schoolDepartments)
      .set({ ...next, updatedAt: new Date() })
      .where(and(eq(schoolDepartments.id, id), eq(schoolDepartments.schoolId, school.id)))
      .returning()
    if (!row) {
      throw new ApiError(404, "NOT_FOUND", "The department was not found.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "school.department_updated",
      entityType: "school_department",
      entityId: id,
      beforeData: { name: current.name, code: current.code },
      afterData: { name: row.name, code: row.code },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    const teacherCount = await teacherCountForDepartment(school.id, id)
    return toPublic(row, teacherCount)
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    const mapped = mapKnownRequestError(error)
    if (mapped) {
      throw mapped
    }
    throw error
  }
}

export async function archiveDepartment(
  school: ResolvedSchool,
  adminId: string,
  id: string,
  meta: Meta,
) {
  const current = await getDepartment(school.id, id)
  if (current.status === "archived") {
    const teacherCount = await teacherCountForDepartment(school.id, id)
    return toPublic(current, teacherCount)
  }
  const teacherCount = await teacherCountForDepartment(school.id, id)
  if (teacherCount > 0) {
    throw new ApiError(
      409,
      "DEPARTMENT_HAS_TEACHERS",
      "Move or archive active teachers before archiving this department.",
    )
  }
  const db = getDb()
  const [row] = await db
    .update(schoolDepartments)
    .set({ status: "archived", headStaffId: null, updatedAt: new Date() })
    .where(and(eq(schoolDepartments.id, id), eq(schoolDepartments.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The department was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.department_archived",
    entityType: "school_department",
    entityId: id,
    beforeData: { status: current.status },
    afterData: { status: "archived" },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return toPublic(row, 0)
}