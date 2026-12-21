import { and, asc, count, desc, eq, ilike, inArray, ne, or } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  grades,
  schoolDepartments,
  schoolStaffCounters,
  sections,
  staffAccounts,
  staffProfiles,
  subjects,
  classTeacherAssignments,
  teacherSectionAssignments,
  teacherSubjectAssignments,
} from "../../../db/schema"
import { logDevPortalCredentials } from "../../../lib/dev-credential-log"
import { mapKnownRequestError } from "../../../lib/map-request-error"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { assertPasswordPolicy, hashPassword } from "../../platform/auth/password"
import { createTeacherPortalPassword, normalizeTeacherLoginUsername } from "./teacher-credentials"
import { markDraftSubmitted } from "./teacher-drafts.service"
import { verifyTeacherPhotoUpload } from "./teacher-photos.service"
import type {
  ClassTeacherAssignmentInput,
  SectionAssignmentInput,
  SubjectAssignmentInput,
  TeacherCreate,
  TeacherDirectoryQuery,
  TeacherUpdate,
} from "./teachers.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

function displayName(first: string, middle: string | null | undefined, last: string) {
  return [first, middle?.trim() || null, last].filter(Boolean).join(" ")
}

async function allocateStaffNumber(schoolId: string) {
  const db = getDb()
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(schoolStaffCounters)
      .where(eq(schoolStaffCounters.schoolId, schoolId))
      .limit(1)
    if (!row) {
      await tx.insert(schoolStaffCounters).values({ schoolId, nextNumber: 2 })
      return `T-${"1".padStart(6, "0")}`
    }
    const current = row.nextNumber
    await tx
      .update(schoolStaffCounters)
      .set({ nextNumber: current + 1 })
      .where(eq(schoolStaffCounters.schoolId, schoolId))
    return `T-${String(current).padStart(6, "0")}`
  })
}

async function getStaffRow(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(staffProfiles)
    .where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The teacher was not found.")
  }
  return row
}

async function assertDepartment(schoolId: string, departmentId: string | null | undefined) {
  if (!departmentId) {
    return
  }
  const [dept] = await getDb()
    .select({ id: schoolDepartments.id, status: schoolDepartments.status })
    .from(schoolDepartments)
    .where(and(eq(schoolDepartments.schoolId, schoolId), eq(schoolDepartments.id, departmentId)))
    .limit(1)
  if (!dept || dept.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose an active department.")
  }
}

async function assertStaffManager(schoolId: string, managerId: string | null | undefined, selfId?: string) {
  if (!managerId) {
    return
  }
  if (selfId && managerId === selfId) {
    throw new ApiError(400, "VALIDATION_ERROR", "A teacher cannot report to themselves.")
  }
  const [manager] = await getDb()
    .select({ id: staffProfiles.id })
    .from(staffProfiles)
    .where(
      and(
        eq(staffProfiles.schoolId, schoolId),
        eq(staffProfiles.id, managerId),
        eq(staffProfiles.status, "active"),
      ),
    )
    .limit(1)
  if (!manager) {
    throw new ApiError(400, "VALIDATION_ERROR", "The reporting manager was not found.")
  }
}

async function assertPortalUsernameAvailable(schoolId: string, loginUsername: string, excludeStaffId?: string) {
  const [conflict] = await getDb()
    .select({ staffId: staffAccounts.staffId })
    .from(staffAccounts)
    .where(
      and(
        eq(staffAccounts.schoolId, schoolId),
        eq(staffAccounts.loginUsername, loginUsername),
        excludeStaffId ? ne(staffAccounts.staffId, excludeStaffId) : undefined,
      ),
    )
    .limit(1)
  if (conflict) {
    throw new ApiError(409, "USERNAME_TAKEN", "That work email is already used for another teacher's portal login.")
  }
}

async function validateSubjectAssignment(schoolId: string, item: SubjectAssignmentInput) {
  const db = getDb()
  const [year] = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, item.academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
  }
  const [subject] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(and(eq(subjects.schoolId, schoolId), eq(subjects.id, item.subjectId)))
    .limit(1)
  if (!subject) {
    throw new ApiError(404, "NOT_FOUND", "The subject was not found.")
  }
  if (item.gradeId) {
    const [grade] = await db
      .select({ id: grades.id })
      .from(grades)
      .where(and(eq(grades.schoolId, schoolId), eq(grades.id, item.gradeId)))
      .limit(1)
    if (!grade) {
      throw new ApiError(404, "NOT_FOUND", "The grade was not found.")
    }
  }
  if (item.sectionId) {
    const [section] = await db
      .select({ id: sections.id })
      .from(sections)
      .where(
        and(
          eq(sections.schoolId, schoolId),
          eq(sections.id, item.sectionId),
          eq(sections.academicYearId, item.academicYearId),
          item.gradeId ? eq(sections.gradeId, item.gradeId) : undefined,
        ),
      )
      .limit(1)
    if (!section) {
      throw new ApiError(400, "VALIDATION_ERROR", "The section does not match the academic year and grade.")
    }
  }
}

async function validateSectionAssignment(schoolId: string, item: SectionAssignmentInput) {
  const db = getDb()
  const [year] = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, item.academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
  }
  const [section] = await db
    .select({ id: sections.id })
    .from(sections)
    .where(
      and(
        eq(sections.schoolId, schoolId),
        eq(sections.id, item.sectionId),
        eq(sections.academicYearId, item.academicYearId),
        eq(sections.gradeId, item.gradeId),
      ),
    )
    .limit(1)
  if (!section) {
    throw new ApiError(400, "VALIDATION_ERROR", "The section does not match the academic year and grade.")
  }
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0]

async function replaceSubjectAssignments(
  tx: Tx,
  schoolId: string,
  staffId: string,
  items: SubjectAssignmentInput[] | undefined,
) {
  if (!items) {
    return
  }
  for (const item of items) {
    await validateSubjectAssignment(schoolId, item)
  }
  const yearIds = [...new Set(items.map((i) => i.academicYearId))]
  if (yearIds.length) {
    await tx
      .update(teacherSubjectAssignments)
      .set({ status: "archived", updatedAt: new Date() })
      .where(
        and(
          eq(teacherSubjectAssignments.schoolId, schoolId),
          eq(teacherSubjectAssignments.staffId, staffId),
          eq(teacherSubjectAssignments.status, "active"),
          inArray(teacherSubjectAssignments.academicYearId, yearIds),
        ),
      )
  }
  for (const item of items) {
    await tx.insert(teacherSubjectAssignments).values({
      schoolId,
      staffId,
      academicYearId: item.academicYearId,
      subjectId: item.subjectId,
      gradeId: item.gradeId ?? null,
      sectionId: item.sectionId ?? null,
      isPrimary: item.isPrimary ?? false,
      status: "active",
    })
  }
}

async function replaceSectionAssignments(
  tx: Tx,
  schoolId: string,
  staffId: string,
  items: SectionAssignmentInput[] | undefined,
) {
  if (!items) {
    return
  }
  for (const item of items) {
    await validateSectionAssignment(schoolId, item)
  }
  const yearIds = [...new Set(items.map((i) => i.academicYearId))]
  if (yearIds.length) {
    await tx
      .update(teacherSectionAssignments)
      .set({ status: "archived", updatedAt: new Date() })
      .where(
        and(
          eq(teacherSectionAssignments.schoolId, schoolId),
          eq(teacherSectionAssignments.staffId, staffId),
          eq(teacherSectionAssignments.status, "active"),
          inArray(teacherSectionAssignments.academicYearId, yearIds),
        ),
      )
  }
  for (const item of items) {
    await tx.insert(teacherSectionAssignments).values({
      schoolId,
      staffId,
      academicYearId: item.academicYearId,
      gradeId: item.gradeId,
      sectionId: item.sectionId,
      status: "active",
    })
  }
}

async function replaceClassTeacherAssignments(
  tx: Tx,
  schoolId: string,
  staffId: string,
  items: ClassTeacherAssignmentInput[] | undefined,
) {
  if (!items) {
    return
  }
  for (const item of items) {
    await validateSectionAssignment(schoolId, item)
  }
  const yearIds = [...new Set(items.map((i) => i.academicYearId))]
  if (yearIds.length) {
    await tx
      .update(classTeacherAssignments)
      .set({ status: "archived", updatedAt: new Date() })
      .where(
        and(
          eq(classTeacherAssignments.schoolId, schoolId),
          eq(classTeacherAssignments.staffId, staffId),
          eq(classTeacherAssignments.status, "active"),
          inArray(classTeacherAssignments.academicYearId, yearIds),
        ),
      )
  }
  for (const item of items) {
    await tx.insert(classTeacherAssignments).values({
      schoolId,
      staffId,
      academicYearId: item.academicYearId,
      gradeId: item.gradeId,
      sectionId: item.sectionId,
      status: "active",
    })
  }
}

async function resolveAcademicYearId(schoolId: string, academicYearId?: string) {
  const db = getDb()
  if (academicYearId) {
    const [year] = await db
      .select()
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
      .limit(1)
    if (!year) {
      throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
    }
    return year
  }
  const [active] = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.status, "active")))
    .limit(1)
  if (!active) {
    throw new ApiError(400, "NO_ACTIVE_YEAR", "Activate an academic year before filtering by subject or class.")
  }
  return active
}

function intersectStaffIds(current: string[] | null, next: string[]) {
  if (next.length === 0) {
    return []
  }
  if (current === null) {
    return next
  }
  const allowed = new Set(next)
  return current.filter((id) => allowed.has(id))
}

function teacherListItem(row: typeof staffProfiles.$inferSelect, departmentName: string | null) {
  return {
    id: row.id,
    employeeId: row.employeeId,
    staffNumber: row.staffNumber,
    displayName: row.displayName,
    designation: row.designation,
    departmentId: row.departmentId,
    departmentName,
    employmentType: row.employmentType,
    employmentStatus: row.employmentStatus,
    workEmail: row.workEmail,
    status: row.status,
    joiningDate: row.joiningDate,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listTeachers(school: ResolvedSchool, query: TeacherDirectoryQuery) {
  const db = getDb()
  const hasAssignmentFilter = Boolean(query.subjectId || query.assignedSectionId || query.classTeacherSectionId)
  let academicYearId: string | undefined

  const filters = [eq(staffProfiles.schoolId, school.id)]
  if (query.status) {
    filters.push(eq(staffProfiles.status, query.status))
  } else {
    filters.push(eq(staffProfiles.status, "active"))
  }
  if (query.departmentId) {
    filters.push(eq(staffProfiles.departmentId, query.departmentId))
  }
  if (query.employmentType) {
    filters.push(eq(staffProfiles.employmentType, query.employmentType))
  }
  if (query.employmentStatus) {
    filters.push(eq(staffProfiles.employmentStatus, query.employmentStatus))
  }
  if (query.q) {
    const pattern = `%${query.q.replace(/[%_]/g, "")}%`
    filters.push(
      or(
        ilike(staffProfiles.displayName, pattern),
        ilike(staffProfiles.employeeId, pattern),
        ilike(staffProfiles.staffNumber, pattern),
        ilike(staffProfiles.workEmail, pattern),
      )!,
    )
  }

  if (hasAssignmentFilter || query.academicYearId) {
    const year = await resolveAcademicYearId(school.id, query.academicYearId)
    academicYearId = year.id
    let staffIds: string[] | null = null

    if (query.subjectId) {
      const rows = await db
        .select({ staffId: teacherSubjectAssignments.staffId })
        .from(teacherSubjectAssignments)
        .where(
          and(
            eq(teacherSubjectAssignments.schoolId, school.id),
            eq(teacherSubjectAssignments.academicYearId, year.id),
            eq(teacherSubjectAssignments.subjectId, query.subjectId),
            eq(teacherSubjectAssignments.status, "active"),
          ),
        )
      staffIds = intersectStaffIds(staffIds, [...new Set(rows.map((row) => row.staffId))])
    }

    if (query.assignedSectionId) {
      const rows = await db
        .select({ staffId: teacherSectionAssignments.staffId })
        .from(teacherSectionAssignments)
        .where(
          and(
            eq(teacherSectionAssignments.schoolId, school.id),
            eq(teacherSectionAssignments.academicYearId, year.id),
            eq(teacherSectionAssignments.sectionId, query.assignedSectionId),
            eq(teacherSectionAssignments.status, "active"),
          ),
        )
      staffIds = intersectStaffIds(staffIds, [...new Set(rows.map((row) => row.staffId))])
    }

    if (query.classTeacherSectionId) {
      const rows = await db
        .select({ staffId: classTeacherAssignments.staffId })
        .from(classTeacherAssignments)
        .where(
          and(
            eq(classTeacherAssignments.schoolId, school.id),
            eq(classTeacherAssignments.academicYearId, year.id),
            eq(classTeacherAssignments.sectionId, query.classTeacherSectionId),
            eq(classTeacherAssignments.status, "active"),
          ),
        )
      staffIds = intersectStaffIds(staffIds, [...new Set(rows.map((row) => row.staffId))])
    }

    if (staffIds !== null && staffIds.length === 0) {
      return {
        teachers: [],
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total: 0,
          totalPages: 1,
        },
        academicYearId: year.id,
      }
    }

    if (staffIds !== null) {
      filters.push(inArray(staffProfiles.id, staffIds))
    }
  }

  const whereClause = and(...filters)
  const countRow = await db.select({ total: count() }).from(staffProfiles).where(whereClause)
  const total = Number(countRow[0]?.total ?? 0)
  const offset = (query.page - 1) * query.pageSize
  const direction = query.direction === "desc" ? desc : asc
  const orderBy =
    query.sort === "employeeId"
      ? direction(staffProfiles.employeeId)
      : query.sort === "created"
        ? direction(staffProfiles.createdAt)
        : direction(staffProfiles.displayName)

  const rows = await db
    .select({
      staff: staffProfiles,
      departmentName: schoolDepartments.name,
    })
    .from(staffProfiles)
    .leftJoin(schoolDepartments, eq(schoolDepartments.id, staffProfiles.departmentId))
    .where(whereClause)
    .orderBy(orderBy)
    .limit(query.pageSize)
    .offset(offset)

  const items = await Promise.all(
    rows.map(async (row) => ({
      ...teacherListItem(row.staff, row.departmentName),
      photoUrl: await assetUrl(row.staff.photoObjectKey),
    })),
  )

  const totalPages = Math.max(1, Math.ceil(total / query.pageSize))
  return {
    teachers: items,
    pagination: { page: query.page, pageSize: query.pageSize, total, totalPages },
    ...(academicYearId ? { academicYearId } : {}),
  }
}

export async function getTeacherDetail(school: ResolvedSchool, id: string, includeSensitive: boolean) {
  const row = await getStaffRow(school.id, id)
  const db = getDb()
  const [department] = row.departmentId
    ? await db
        .select({ name: schoolDepartments.name, code: schoolDepartments.code })
        .from(schoolDepartments)
        .where(eq(schoolDepartments.id, row.departmentId))
        .limit(1)
    : [null]

  const [manager] = row.reportingManagerId
    ? await db
        .select({ id: staffProfiles.id, displayName: staffProfiles.displayName })
        .from(staffProfiles)
        .where(eq(staffProfiles.id, row.reportingManagerId))
        .limit(1)
    : [null]

  const subjectAssignments = await db
    .select()
    .from(teacherSubjectAssignments)
    .where(
      and(eq(teacherSubjectAssignments.schoolId, school.id), eq(teacherSubjectAssignments.staffId, id)),
    )
    .orderBy(desc(teacherSubjectAssignments.createdAt))

  const sectionAssignments = await db
    .select()
    .from(teacherSectionAssignments)
    .where(
      and(eq(teacherSectionAssignments.schoolId, school.id), eq(teacherSectionAssignments.staffId, id)),
    )
    .orderBy(desc(teacherSectionAssignments.createdAt))

  const classTeacherRows = await db
    .select()
    .from(classTeacherAssignments)
    .where(and(eq(classTeacherAssignments.schoolId, school.id), eq(classTeacherAssignments.staffId, id)))
    .orderBy(desc(classTeacherAssignments.createdAt))

  const [account] = await db
    .select({
      id: staffAccounts.id,
      loginUsername: staffAccounts.loginUsername,
      status: staffAccounts.status,
      mustChangePassword: staffAccounts.mustChangePassword,
      lastLoginAt: staffAccounts.lastLoginAt,
      provisionedAt: staffAccounts.provisionedAt,
    })
    .from(staffAccounts)
    .where(and(eq(staffAccounts.schoolId, school.id), eq(staffAccounts.staffId, id)))
    .limit(1)

  return {
    teacher: {
      id: row.id,
      employeeId: row.employeeId,
      staffNumber: row.staffNumber,
      firstName: row.firstName,
      middleName: row.middleName,
      lastName: row.lastName,
      displayName: row.displayName,
      dateOfBirth: row.dateOfBirth,
      gender: row.gender,
      bloodGroup: row.bloodGroup,
      personalEmail: row.personalEmail,
      personalPhone: row.personalPhone,
      personalPhoneAlt: row.personalPhoneAlt,
      departmentId: row.departmentId,
      departmentName: department?.name ?? null,
      departmentCode: department?.code ?? null,
      designation: row.designation,
      employmentType: row.employmentType,
      employmentStatus: row.employmentStatus,
      joiningDate: row.joiningDate,
      reportingManagerId: row.reportingManagerId,
      reportingManagerName: manager?.displayName ?? null,
      workEmail: row.workEmail,
      workPhone: row.workPhone,
      qualification: row.qualification,
      specialization: row.specialization,
      yearsExperience: row.yearsExperience,
      address: {
        line1: row.addressLine1,
        line2: row.addressLine2,
        city: row.city,
        state: row.state,
        postalCode: row.postalCode,
        country: row.country,
      },
      emergencyContact: {
        name: row.emergencyContactName,
        relationship: row.emergencyContactRelationship,
        phone: row.emergencyContactPhone,
      },
      internalNotes: includeSensitive ? row.internalNotes : null,
      status: row.status,
      photoUrl: await assetUrl(row.photoObjectKey),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    subjectAssignments: subjectAssignments.map((a) => ({
      id: a.id,
      academicYearId: a.academicYearId,
      subjectId: a.subjectId,
      gradeId: a.gradeId,
      sectionId: a.sectionId,
      isPrimary: a.isPrimary,
      status: a.status,
      createdAt: a.createdAt.toISOString(),
    })),
    sectionAssignments: sectionAssignments.map((a) => ({
      id: a.id,
      academicYearId: a.academicYearId,
      gradeId: a.gradeId,
      sectionId: a.sectionId,
      status: a.status,
      createdAt: a.createdAt.toISOString(),
    })),
    classTeacherAssignments: classTeacherRows.map((a) => ({
      id: a.id,
      academicYearId: a.academicYearId,
      gradeId: a.gradeId,
      sectionId: a.sectionId,
      status: a.status,
      createdAt: a.createdAt.toISOString(),
    })),
    portalAccount: account
      ? {
          ...account,
          lastLoginAt: account.lastLoginAt?.toISOString() ?? null,
          provisionedAt: account.provisionedAt.toISOString(),
        }
      : null,
  }
}

export type CreateTeacherOptions = {
  initialPassword?: string
  skipDevCredentialLog?: boolean
  /** External photo URL from bulk import; stored on the staff record as-is. */
  photoUrl?: string
}

export async function createTeacher(
  school: ResolvedSchool,
  adminId: string,
  body: TeacherCreate,
  meta: Meta,
  options?: CreateTeacherOptions,
) {
  await assertDepartment(school.id, body.departmentId)
  await assertStaffManager(school.id, body.reportingManagerId)
  const loginUsername = normalizeTeacherLoginUsername(body.workEmail)
  if (body.enablePortalAccount ?? true) {
    await assertPortalUsernameAvailable(school.id, loginUsername)
  }
  let photoKey: string | null = null
  if (body.photoUploadId) {
    photoKey = await verifyTeacherPhotoUpload(school.id, body.photoUploadId)
  } else if (options?.photoUrl) {
    photoKey = options.photoUrl
  }
  const staffNumber = await allocateStaffNumber(school.id)
  const employeeId = body.employeeId?.trim() || staffNumber

  const db = getDb()
  let staffId = ""
  let tempPassword: string | null = null
  try {
    staffId = await db.transaction(async (tx) => {
      const name = displayName(body.firstName, body.middleName, body.lastName)
      const [staff] = await tx
        .insert(staffProfiles)
        .values({
          schoolId: school.id,
          employeeId,
          staffNumber,
          firstName: body.firstName,
          middleName: body.middleName?.trim() || null,
          lastName: body.lastName,
          displayName: name,
          dateOfBirth: body.dateOfBirth ?? null,
          gender: body.gender ?? null,
          bloodGroup: body.bloodGroup?.trim() || null,
          photoObjectKey: photoKey,
          personalEmail: body.personalEmail?.trim() || null,
          personalPhone: body.personalPhone?.trim() || null,
          personalPhoneAlt: body.personalPhoneAlt?.trim() || null,
          departmentId: body.departmentId ?? null,
          designation: body.designation,
          employmentType: body.employmentType ?? "full_time",
          employmentStatus: body.employmentStatus ?? "active",
          joiningDate: body.joiningDate,
          reportingManagerId: body.reportingManagerId ?? null,
          workEmail: body.workEmail.trim(),
          workPhone: body.workPhone?.trim() || null,
          qualification: body.qualification?.trim() || null,
          specialization: body.specialization?.trim() || null,
          yearsExperience: body.yearsExperience ?? null,
          addressLine1: body.addressLine1,
          addressLine2: body.addressLine2?.trim() || null,
          city: body.city,
          state: body.state,
          postalCode: body.postalCode,
          country: body.country,
          emergencyContactName: body.emergencyContactName?.trim() || null,
          emergencyContactRelationship: body.emergencyContactRelationship?.trim() || null,
          emergencyContactPhone: body.emergencyContactPhone?.trim() || null,
          internalNotes: body.internalNotes?.trim() || null,
        })
        .returning()
      if (!staff) {
        throw new ApiError(500, "INTERNAL_ERROR", "The teacher could not be created.")
      }

      await replaceSubjectAssignments(tx, school.id, staff.id, body.subjectAssignments)
      await replaceSectionAssignments(tx, school.id, staff.id, body.sectionAssignments)
      await replaceClassTeacherAssignments(tx, school.id, staff.id, body.classTeacherAssignments)

      if (body.enablePortalAccount ?? true) {
        let passwordHash: string
        if (options?.initialPassword) {
          assertPasswordPolicy(options.initialPassword)
          passwordHash = await hashPassword(options.initialPassword)
        } else {
          const creds = await createTeacherPortalPassword()
          tempPassword = creds.plain
          passwordHash = creds.hash
        }
        await tx.insert(staffAccounts).values({
          schoolId: school.id,
          staffId: staff.id,
          loginUsername,
          passwordHash,
          mustChangePassword: true,
          status: "active",
        })
      }

      return staff.id
    })

    if (tempPassword && !options?.skipDevCredentialLog) {
      logDevPortalCredentials("TEACHER ACCOUNT CREATED", {
        schoolCode: school.schoolCode,
        displayName: displayName(body.firstName, body.middleName, body.lastName),
        loginIdentifier: loginUsername,
        temporaryPassword: tempPassword,
      })
    }

    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "school.teacher_created",
      entityType: "staff_profile",
      entityId: staffId,
      afterData: { staffNumber, employeeId },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })

    if (body.draftId) {
      await markDraftSubmitted(school.id, body.draftId, staffId)
    }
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
  if (body.classTeacherAssignments?.length) {
    const { afterClassTeacherAssignmentChange } = await import("../../realtime/chat/chat-hooks")
    for (const assignment of body.classTeacherAssignments) {
      afterClassTeacherAssignmentChange({
        schoolId: school.id,
        tenantId: school.tenantId,
        academicYearId: assignment.academicYearId,
        gradeId: assignment.gradeId,
        sectionId: assignment.sectionId,
      })
    }
  }
  return getTeacherDetail(school, staffId, true)
}

export async function updateTeacher(
  school: ResolvedSchool,
  adminId: string,
  id: string,
  body: TeacherUpdate,
  meta: Meta,
) {
  const current = await getStaffRow(school.id, id)
  if (current.status === "archived") {
    throw new ApiError(409, "TEACHER_ARCHIVED", "Archived teachers cannot be edited.")
  }
  const departmentId = body.departmentId !== undefined ? body.departmentId : current.departmentId
  await assertDepartment(school.id, departmentId)
  const reportingManagerId =
    body.reportingManagerId !== undefined ? body.reportingManagerId : current.reportingManagerId
  await assertStaffManager(school.id, reportingManagerId, id)

  let photoKey = current.photoObjectKey
  if (body.photoUploadId !== undefined) {
    photoKey = body.photoUploadId ? await verifyTeacherPhotoUpload(school.id, body.photoUploadId) : null
  }

  const workEmail = body.workEmail?.trim() ?? current.workEmail
  const loginUsername = normalizeTeacherLoginUsername(workEmail)

  const firstName = body.firstName ?? current.firstName
  const middleName = body.middleName !== undefined ? body.middleName : current.middleName
  const lastName = body.lastName ?? current.lastName

  const db = getDb()
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .update(staffProfiles)
        .set({
          employeeId: body.employeeId?.trim() ?? current.employeeId,
          firstName,
          middleName,
          lastName,
          displayName: displayName(firstName, middleName, lastName),
          dateOfBirth: body.dateOfBirth !== undefined ? body.dateOfBirth : current.dateOfBirth,
          gender: body.gender !== undefined ? body.gender : current.gender,
          bloodGroup: body.bloodGroup !== undefined ? body.bloodGroup : current.bloodGroup,
          photoObjectKey: photoKey,
          personalEmail: body.personalEmail !== undefined ? body.personalEmail?.trim() || null : current.personalEmail,
          personalPhone: body.personalPhone !== undefined ? body.personalPhone?.trim() || null : current.personalPhone,
          personalPhoneAlt:
            body.personalPhoneAlt !== undefined ? body.personalPhoneAlt?.trim() || null : current.personalPhoneAlt,
          departmentId,
          designation: body.designation ?? current.designation,
          employmentType: body.employmentType ?? current.employmentType,
          employmentStatus: body.employmentStatus ?? current.employmentStatus,
          joiningDate: body.joiningDate ?? current.joiningDate,
          reportingManagerId,
          workEmail,
          workPhone: body.workPhone !== undefined ? body.workPhone?.trim() || null : current.workPhone,
          qualification: body.qualification !== undefined ? body.qualification : current.qualification,
          specialization: body.specialization !== undefined ? body.specialization : current.specialization,
          yearsExperience: body.yearsExperience !== undefined ? body.yearsExperience : current.yearsExperience,
          addressLine1: body.addressLine1 ?? current.addressLine1,
          addressLine2: body.addressLine2 !== undefined ? body.addressLine2 : current.addressLine2,
          city: body.city ?? current.city,
          state: body.state ?? current.state,
          postalCode: body.postalCode ?? current.postalCode,
          country: body.country ?? current.country,
          emergencyContactName:
            body.emergencyContactName !== undefined ? body.emergencyContactName : current.emergencyContactName,
          emergencyContactRelationship:
            body.emergencyContactRelationship !== undefined
              ? body.emergencyContactRelationship
              : current.emergencyContactRelationship,
          emergencyContactPhone:
            body.emergencyContactPhone !== undefined ? body.emergencyContactPhone : current.emergencyContactPhone,
          internalNotes: body.internalNotes !== undefined ? body.internalNotes : current.internalNotes,
          status: body.status ?? current.status,
          updatedAt: new Date(),
        })
        .where(and(eq(staffProfiles.id, id), eq(staffProfiles.schoolId, school.id)))
        .returning()
      if (!row) {
        throw new ApiError(404, "NOT_FOUND", "The teacher was not found.")
      }

      await replaceSubjectAssignments(tx, school.id, id, body.subjectAssignments)
      await replaceSectionAssignments(tx, school.id, id, body.sectionAssignments)
      await replaceClassTeacherAssignments(tx, school.id, id, body.classTeacherAssignments)

      const [account] = await tx
        .select({ loginUsername: staffAccounts.loginUsername })
        .from(staffAccounts)
        .where(and(eq(staffAccounts.schoolId, school.id), eq(staffAccounts.staffId, id)))
        .limit(1)
      if (account && account.loginUsername !== loginUsername) {
        await assertPortalUsernameAvailable(school.id, loginUsername, id)
        await tx
          .update(staffAccounts)
          .set({ loginUsername, updatedAt: new Date() })
          .where(and(eq(staffAccounts.schoolId, school.id), eq(staffAccounts.staffId, id)))
      }
    })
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

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.teacher_updated",
    entityType: "staff_profile",
    entityId: id,
    beforeData: { employeeId: current.employeeId },
    afterData: { displayName: displayName(firstName, middleName, lastName) },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  if (body.classTeacherAssignments?.length) {
    const { afterClassTeacherAssignmentChange } = await import("../../realtime/chat/chat-hooks")
    for (const assignment of body.classTeacherAssignments) {
      afterClassTeacherAssignmentChange({
        schoolId: school.id,
        tenantId: school.tenantId,
        academicYearId: assignment.academicYearId,
        gradeId: assignment.gradeId,
        sectionId: assignment.sectionId,
      })
    }
  }
  return getTeacherDetail(school, id, true)
}

export async function archiveTeacher(school: ResolvedSchool, adminId: string, id: string, meta: Meta) {
  const current = await getStaffRow(school.id, id)
  if (current.status === "archived") {
    return getTeacherDetail(school, id, true)
  }
  const db = getDb()
  await db
    .update(staffProfiles)
    .set({ status: "archived", employmentStatus: "inactive", updatedAt: new Date() })
    .where(and(eq(staffProfiles.id, id), eq(staffProfiles.schoolId, school.id)))
  await db
    .update(teacherSubjectAssignments)
    .set({ status: "archived", updatedAt: new Date() })
    .where(
      and(
        eq(teacherSubjectAssignments.staffId, id),
        eq(teacherSubjectAssignments.schoolId, school.id),
        eq(teacherSubjectAssignments.status, "active"),
      ),
    )
  await db
    .update(teacherSectionAssignments)
    .set({ status: "archived", updatedAt: new Date() })
    .where(
      and(
        eq(teacherSectionAssignments.staffId, id),
        eq(teacherSectionAssignments.schoolId, school.id),
        eq(teacherSectionAssignments.status, "active"),
      ),
    )
  await db
    .update(classTeacherAssignments)
    .set({ status: "archived", updatedAt: new Date() })
    .where(
      and(
        eq(classTeacherAssignments.staffId, id),
        eq(classTeacherAssignments.schoolId, school.id),
        eq(classTeacherAssignments.status, "active"),
      ),
    )
  await db
    .update(staffAccounts)
    .set({ status: "disabled", updatedAt: new Date() })
    .where(and(eq(staffAccounts.staffId, id), eq(staffAccounts.schoolId, school.id)))
  await db
    .update(schoolDepartments)
    .set({ headStaffId: null, updatedAt: new Date() })
    .where(and(eq(schoolDepartments.schoolId, school.id), eq(schoolDepartments.headStaffId, id)))
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.teacher_archived",
    entityType: "staff_profile",
    entityId: id,
    beforeData: { status: current.status },
    afterData: { status: "archived" },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getTeacherDetail(school, id, true)
}

export async function provisionPortalAccount(
  school: ResolvedSchool,
  adminId: string,
  staffId: string,
  meta: Meta,
) {
  const staff = await getStaffRow(school.id, staffId)
  const db = getDb()
  const [existing] = await db
    .select({ id: staffAccounts.id })
    .from(staffAccounts)
    .where(and(eq(staffAccounts.schoolId, school.id), eq(staffAccounts.staffId, staffId)))
    .limit(1)
  if (existing) {
    throw new ApiError(409, "ACCOUNT_EXISTS", "A portal account already exists for this teacher.")
  }
  const loginUsername = normalizeTeacherLoginUsername(staff.workEmail)
  await assertPortalUsernameAvailable(school.id, loginUsername, staffId)
  const creds = await createTeacherPortalPassword()
  const [row] = await db
    .insert(staffAccounts)
    .values({
      schoolId: school.id,
      staffId,
      loginUsername,
      passwordHash: creds.hash,
      mustChangePassword: true,
      status: "active",
    })
    .returning()
  logDevPortalCredentials("TEACHER ACCOUNT CREATED", {
    schoolCode: school.schoolCode,
    displayName: staff.displayName,
    loginIdentifier: loginUsername,
    temporaryPassword: creds.plain,
  })
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.teacher_account_provisioned",
    entityType: "staff_account",
    entityId: row!.id,
    afterData: { loginUsername: row!.loginUsername },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return {
    loginUsername: row!.loginUsername,
    status: row!.status,
    mustChangePassword: row!.mustChangePassword,
  }
}

export async function setPortalAccountStatus(
  school: ResolvedSchool,
  adminId: string,
  staffId: string,
  status: "active" | "disabled",
  meta: Meta,
) {
  await getStaffRow(school.id, staffId)
  const db = getDb()
  const [row] = await db
    .update(staffAccounts)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(staffAccounts.schoolId, school.id), eq(staffAccounts.staffId, staffId)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "No portal account exists for this teacher.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: status === "active" ? "school.teacher_account_activated" : "school.teacher_account_disabled",
    entityType: "staff_account",
    entityId: row.id,
    afterData: { status },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { status: row.status }
}

export async function resetPortalCredentials(
  school: ResolvedSchool,
  adminId: string,
  staffId: string,
  meta: Meta,
) {
  const staff = await getStaffRow(school.id, staffId)
  const creds = await createTeacherPortalPassword()
  const db = getDb()
  const [row] = await db
    .update(staffAccounts)
    .set({ passwordHash: creds.hash, mustChangePassword: true, updatedAt: new Date() })
    .where(and(eq(staffAccounts.schoolId, school.id), eq(staffAccounts.staffId, staffId)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "No portal account exists for this teacher.")
  }
  logDevPortalCredentials("TEACHER PASSWORD RESET", {
    schoolCode: school.schoolCode,
    displayName: staff.displayName,
    loginIdentifier: row.loginUsername,
    temporaryPassword: creds.plain,
  })
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.teacher_account_reset_initiated",
    entityType: "staff_account",
    entityId: row.id,
    afterData: { mustChangePassword: true },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { mustChangePassword: true }
}