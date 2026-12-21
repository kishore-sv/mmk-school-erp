import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  grades,
  guardianRelationships,
  parentProfiles,
  schoolStudentCounters,
  sections,
  studentAccounts,
  studentEnrollments,
  students,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { mapKnownRequestError } from "../../../lib/map-request-error"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { allocatePortalLoginUsername } from "../portal/portal-login-username"
import { markDraftSubmitted } from "./student-drafts.service"
import { assertPasswordPolicy, hashPassword } from "../../platform/auth/password"
import { hashInitialStudentPassword } from "./student-credentials"
import { verifyStudentPhotoUpload } from "./student-photos.service"
import type { StudentCreate, StudentDirectoryQuery, StudentUpdate } from "./students.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

function displayName(first: string, middle: string | null | undefined, last: string) {
  return [first, middle?.trim() || null, last].filter(Boolean).join(" ")
}

async function allocateStudentNumber(schoolId: string) {
  const db = getDb()
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(schoolStudentCounters)
      .where(eq(schoolStudentCounters.schoolId, schoolId))
      .limit(1)
    if (!row) {
      await tx.insert(schoolStudentCounters).values({ schoolId, nextNumber: 2 })
      return `S-${"1".padStart(6, "0")}`
    }
    const current = row.nextNumber
    await tx
      .update(schoolStudentCounters)
      .set({ nextNumber: current + 1 })
      .where(eq(schoolStudentCounters.schoolId, schoolId))
    return `S-${String(current).padStart(6, "0")}`
  })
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
    throw new ApiError(400, "NO_ACTIVE_YEAR", "Activate an academic year before managing students.")
  }
  return active
}

async function assertPlacement(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  const db = getDb()
  const [year] = await db
    .select({ status: academicYears.status })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year || (year.status !== "active" && year.status !== "upcoming")) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose an active or upcoming academic year.")
  }
  const [section] = await db
    .select()
    .from(sections)
    .where(
      and(
        eq(sections.schoolId, schoolId),
        eq(sections.id, sectionId),
        eq(sections.academicYearId, academicYearId),
        eq(sections.gradeId, gradeId),
      ),
    )
    .limit(1)
  if (!section) {
    throw new ApiError(400, "VALIDATION_ERROR", "The section does not match the academic year and grade.")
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

async function assertRollAvailable(
  schoolId: string,
  academicYearId: string,
  sectionId: string,
  rollNumber: string,
  excludeStudentId?: string,
) {
  const db = getDb()
  const [conflict] = await db
    .select({ studentId: studentEnrollments.studentId })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.sectionId, sectionId),
        eq(studentEnrollments.rollNumber, rollNumber),
        eq(studentEnrollments.status, "active"),
        excludeStudentId ? ne(studentEnrollments.studentId, excludeStudentId) : undefined,
      ),
    )
    .limit(1)
  if (conflict) {
    throw new ApiError(409, "ROLL_TAKEN", "That roll number is already assigned in this section.")
  }
}

function studentPublic(row: typeof students.$inferSelect, enrollment?: typeof studentEnrollments.$inferSelect | null) {
  return {
    id: row.id,
    studentNumber: row.studentNumber,
    admissionNumber: row.admissionNumber,
    firstName: row.firstName,
    middleName: row.middleName,
    lastName: row.lastName,
    displayName: row.displayName,
    dateOfBirth: row.dateOfBirth,
    gender: row.gender,
    bloodGroup: row.bloodGroup,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    placement: enrollment
      ? {
          enrollmentId: enrollment.id,
          academicYearId: enrollment.academicYearId,
          gradeId: enrollment.gradeId,
          sectionId: enrollment.sectionId,
          rollNumber: enrollment.rollNumber,
          status: enrollment.status,
        }
      : null,
  }
}

function buildStudentDirectoryWhere(school: ResolvedSchool, academicYearId: string, query: StudentDirectoryQuery) {
  const filters = [
    eq(students.schoolId, school.id),
    eq(studentEnrollments.schoolId, school.id),
    eq(studentEnrollments.academicYearId, academicYearId),
  ]
  if (query.status) {
    filters.push(eq(students.status, query.status))
  } else {
    filters.push(eq(students.status, "active"))
  }
  if (query.gradeId) {
    filters.push(eq(studentEnrollments.gradeId, query.gradeId))
  }
  if (query.sectionId) {
    filters.push(eq(studentEnrollments.sectionId, query.sectionId))
  }
  if (query.q) {
    const pattern = `%${query.q.replace(/[%_]/g, "")}%`
    filters.push(
      or(
        ilike(students.displayName, pattern),
        ilike(students.studentNumber, pattern),
        ilike(studentEnrollments.rollNumber, pattern),
      )!,
    )
  }
  return and(...filters)
}

function studentDirectoryOrderBy(query: StudentDirectoryQuery) {
  const direction = query.direction === "desc" ? desc : asc
  return query.sort === "roll"
    ? direction(studentEnrollments.rollNumber)
    : query.sort === "created"
      ? direction(students.createdAt)
      : direction(students.displayName)
}

export async function listStudentIdsForExport(
  school: ResolvedSchool,
  query: StudentDirectoryQuery & { pageSize: number },
) {
  const year = await resolveAcademicYearId(school.id, query.academicYearId)
  const db = getDb()
  const whereClause = buildStudentDirectoryWhere(school, year.id, query)

  const countRow = await db
    .select({ total: count() })
    .from(students)
    .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id))
    .where(whereClause)
  const total = Number(countRow[0]?.total ?? 0)

  const offset = (query.page - 1) * query.pageSize
  const rows = await db
    .select({ id: students.id })
    .from(students)
    .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id))
    .where(whereClause)
    .orderBy(studentDirectoryOrderBy(query))
    .limit(query.pageSize)
    .offset(offset)

  const totalPages = Math.max(1, Math.ceil(total / query.pageSize))
  return {
    ids: rows.map((row) => row.id),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages,
    },
    academicYearId: year.id,
  }
}

export async function listStudents(school: ResolvedSchool, query: StudentDirectoryQuery) {
  const year = await resolveAcademicYearId(school.id, query.academicYearId)
  const db = getDb()
  const whereClause = buildStudentDirectoryWhere(school, year.id, query)
  const countRow = await db
    .select({ total: count() })
    .from(students)
    .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id))
    .where(whereClause)
  const total = Number(countRow[0]?.total ?? 0)

  const offset = (query.page - 1) * query.pageSize

  const rows = await db
    .select({
      student: students,
      enrollment: studentEnrollments,
      gradeName: grades.name,
      sectionName: sections.name,
      yearName: academicYears.name,
    })
    .from(students)
    .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id))
    .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .innerJoin(academicYears, eq(academicYears.id, studentEnrollments.academicYearId))
    .where(whereClause)
    .orderBy(studentDirectoryOrderBy(query))
    .limit(query.pageSize)
    .offset(offset)

  const studentIds = rows.map((row) => row.student.id)
  const portalAccounts =
    studentIds.length > 0
      ? await db
          .select({
            studentId: studentAccounts.studentId,
            loginUsername: studentAccounts.loginUsername,
          })
          .from(studentAccounts)
          .where(
            and(eq(studentAccounts.schoolId, school.id), inArray(studentAccounts.studentId, studentIds)),
          )
      : []
  const portalUsernameByStudent = new Map(portalAccounts.map((row) => [row.studentId, row.loginUsername]))

  const guardians =
    studentIds.length > 0
      ? await db
          .select({
            studentId: guardianRelationships.studentId,
            name: parentProfiles.fullName,
            phone: parentProfiles.phone,
          })
          .from(guardianRelationships)
          .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
          .where(
            and(
              eq(guardianRelationships.schoolId, school.id),
              inArray(guardianRelationships.studentId, studentIds),
              eq(guardianRelationships.isPrimary, true),
              eq(guardianRelationships.status, "active"),
            ),
          )
      : []
  const guardianByStudent = new Map(guardians.map((row) => [row.studentId, row]))

  const items = await Promise.all(
    rows.map(async (row) => {
      const guardian = guardianByStudent.get(row.student.id)
      return {
        ...studentPublic(row.student, row.enrollment),
        gradeName: row.gradeName,
        sectionName: row.sectionName,
        academicYearName: row.yearName,
        portalLoginUsername: portalUsernameByStudent.get(row.student.id) ?? null,
        primaryGuardianName: guardian?.name ?? null,
        primaryGuardianPhone: guardian?.phone ?? null,
        photoUrl: await assetUrl(row.student.photoObjectKey),
      }
    }),
  )

  const totalPages = Math.max(1, Math.ceil(total / query.pageSize))
  return {
    students: items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages,
    },
    academicYearId: year.id,
  }
}

async function getStudentRow(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The student was not found.")
  }
  return row
}

export async function getStudentDetail(school: ResolvedSchool, id: string, includeSensitive: boolean) {
  const row = await getStudentRow(school.id, id)
  const db = getDb()
  const [enrollment] = await db
    .select()
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.studentId, id),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .orderBy(desc(studentEnrollments.createdAt))
    .limit(1)

  const guardians = await db
    .select({
      relationship: guardianRelationships,
      parent: parentProfiles,
    })
    .from(guardianRelationships)
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .where(and(eq(guardianRelationships.schoolId, school.id), eq(guardianRelationships.studentId, id)))

  const [account] = await db
    .select({
      id: studentAccounts.id,
      loginUsername: studentAccounts.loginUsername,
      status: studentAccounts.status,
      mustChangePassword: studentAccounts.mustChangePassword,
      lastLoginAt: studentAccounts.lastLoginAt,
      provisionedAt: studentAccounts.provisionedAt,
    })
    .from(studentAccounts)
    .where(and(eq(studentAccounts.schoolId, school.id), eq(studentAccounts.studentId, id)))
    .limit(1)

  const [gradeName, sectionName, yearName] = enrollment
    ? await Promise.all([
        db.select({ name: grades.name }).from(grades).where(eq(grades.id, enrollment.gradeId)).then((r) => r[0]?.name ?? null),
        db.select({ name: sections.name }).from(sections).where(eq(sections.id, enrollment.sectionId)).then((r) => r[0]?.name ?? null),
        db
          .select({ name: academicYears.name })
          .from(academicYears)
          .where(eq(academicYears.id, enrollment.academicYearId))
          .then((r) => r[0]?.name ?? null),
      ])
    : [null, null, null]

  const historyRows = await db
    .select({
      enrollment: studentEnrollments,
      yearName: academicYears.name,
      yearStatus: academicYears.status,
      gradeName: grades.name,
      sectionName: sections.name,
    })
    .from(studentEnrollments)
    .innerJoin(academicYears, eq(academicYears.id, studentEnrollments.academicYearId))
    .leftJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentEnrollments.schoolId, school.id), eq(studentEnrollments.studentId, id)))
    .orderBy(desc(academicYears.startDate), desc(studentEnrollments.createdAt))

  const activeYear = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, school.id), eq(academicYears.status, "active")))
    .limit(1)
    .then((r) => r[0]?.id ?? null)

  const academicHistory = historyRows.map((item) => {
    const outcome =
      item.enrollment.yearEndOutcome ??
      (activeYear === item.enrollment.academicYearId && item.enrollment.status === "active"
        ? "current"
        : null)
    return {
      academicYearId: item.enrollment.academicYearId,
      academicYearName: item.yearName,
      academicYearStatus: item.yearStatus,
      gradeName: item.gradeName,
      sectionName: item.sectionName,
      rollNumber: item.enrollment.rollNumber,
      enrollmentStatus: item.enrollment.status,
      outcome,
    }
  })

  return {
  student: {
      ...studentPublic(row, enrollment ?? null),
      nationality: row.nationality,
      motherTongue: row.motherTongue,
      previousSchool: row.previousSchool,
      internalNotes: includeSensitive ? row.internalNotes : null,
      address: {
        line1: row.addressLine1,
        line2: row.addressLine2,
        city: row.city,
        state: row.state,
        postalCode: row.postalCode,
        country: row.country,
      },
      sensitive: includeSensitive
        ? {
            casteCategory: row.casteCategory,
            casteSubcategory: row.casteSubcategory,
            community: row.community,
          }
        : null,
      photoUrl: await assetUrl(row.photoObjectKey),
      gradeName,
      sectionName,
      academicYearName: yearName,
    },
    guardians: guardians.map((g) => ({
      id: g.relationship.id,
      relationshipType: g.relationship.relationshipType,
      isPrimary: g.relationship.isPrimary,
      isEmergencyContact: g.relationship.isEmergencyContact,
      status: g.relationship.status,
      parentProfileId: g.parent.id,
      fullName: g.parent.fullName,
      phone: g.parent.phone,
      phoneAlt: g.parent.phoneAlt,
      email: g.parent.email,
      occupation: g.parent.occupation,
    })),
    portalAccount: account
      ? {
          ...account,
          lastLoginAt: account.lastLoginAt?.toISOString() ?? null,
          provisionedAt: account.provisionedAt.toISOString(),
        }
      : null,
    academicHistory,
  }
}

export type CreateStudentOptions = {
  initialPassword?: string
  /** External photo URL from bulk import; stored on the student record as-is. */
  photoUrl?: string
}

export async function createStudent(
  school: ResolvedSchool,
  adminId: string,
  body: StudentCreate,
  meta: Meta,
  options?: CreateStudentOptions,
) {
  await assertPlacement(school.id, body.academicYearId, body.gradeId, body.sectionId)
  await assertRollAvailable(
    school.id,
    body.academicYearId,
    body.sectionId,
    body.rollNumber.trim(),
  )
  let photoKey: string | null = null
  if (body.photoUploadId) {
    photoKey = await verifyStudentPhotoUpload(school.id, body.photoUploadId)
  } else if (options?.photoUrl) {
    photoKey = options.photoUrl
  }

  const db = getDb()
  let studentId = ""
  const studentNumber = await allocateStudentNumber(school.id)
  try {
    studentId = await db.transaction(async (tx) => {
      const name = displayName(body.firstName, body.middleName, body.lastName)
      const [student] = await tx
        .insert(students)
        .values({
          schoolId: school.id,
          studentNumber,
          admissionNumber: body.admissionNumber?.trim() || null,
          firstName: body.firstName,
          middleName: body.middleName?.trim() || null,
          lastName: body.lastName,
          displayName: name,
          dateOfBirth: body.dateOfBirth,
          gender: body.gender ?? null,
          bloodGroup: body.bloodGroup?.trim() || null,
          photoObjectKey: photoKey,
          nationality: body.nationality?.trim() || null,
          motherTongue: body.motherTongue?.trim() || null,
          previousSchool: body.previousSchool?.trim() || null,
          internalNotes: body.internalNotes?.trim() || null,
          addressLine1: body.addressLine1,
          addressLine2: body.addressLine2?.trim() || null,
          city: body.city,
          state: body.state,
          postalCode: body.postalCode,
          country: body.country,
          casteCategory: body.casteCategory?.trim() || null,
          casteSubcategory: body.casteSubcategory?.trim() || null,
          community: body.community?.trim() || null,
        })
        .returning()
      if (!student) {
        throw new ApiError(500, "INTERNAL_ERROR", "The student could not be created.")
      }
      const [enrollment] = await tx
        .insert(studentEnrollments)
        .values({
          schoolId: school.id,
          studentId: student.id,
          academicYearId: body.academicYearId,
          gradeId: body.gradeId,
          sectionId: body.sectionId,
          rollNumber: body.rollNumber.trim(),
        })
        .returning()

      const primaryIndex = body.guardians.findIndex((g) => g.isPrimary)
      const primaryGuardianIndex = primaryIndex >= 0 ? primaryIndex : 0
      for (let index = 0; index < body.guardians.length; index++) {
        const guardian = body.guardians[index]!
        let parentId = guardian.linkParentProfileId
        if (parentId) {
          const [linked] = await tx
            .select({ id: parentProfiles.id })
            .from(parentProfiles)
            .where(and(eq(parentProfiles.schoolId, school.id), eq(parentProfiles.id, parentId)))
            .limit(1)
          if (!linked) {
            throw new ApiError(404, "NOT_FOUND", "The parent profile was not found.")
          }
        } else {
          const [existing] = await tx
            .select()
            .from(parentProfiles)
            .where(and(eq(parentProfiles.schoolId, school.id), eq(parentProfiles.phone, guardian.phone.trim())))
            .limit(1)
          if (existing) {
            parentId = existing.id
          } else {
            const [createdParent] = await tx
              .insert(parentProfiles)
              .values({
                schoolId: school.id,
                fullName: guardian.fullName,
                phone: guardian.phone.trim(),
                phoneAlt: guardian.phoneAlt?.trim() || null,
                email: guardian.email?.trim() || null,
                occupation: guardian.occupation?.trim() || null,
              })
              .returning()
            parentId = createdParent!.id
          }
        }
        await tx.insert(guardianRelationships).values({
          schoolId: school.id,
          studentId: student.id,
          parentProfileId: parentId,
          relationshipType: guardian.relationshipType,
          isPrimary: index === primaryGuardianIndex,
          isEmergencyContact: guardian.isEmergencyContact ?? false,
        })
      }

      if (body.enablePortalAccount ?? true) {
        const loginUsername = await allocatePortalLoginUsername(tx, school.id, school.schoolCode)
        let passwordHash: string
        if (options?.initialPassword) {
          assertPasswordPolicy(options.initialPassword)
          passwordHash = await hashPassword(options.initialPassword)
        } else {
          passwordHash = await hashInitialStudentPassword(body.dateOfBirth)
        }
        await tx.insert(studentAccounts).values({
          schoolId: school.id,
          studentId: student.id,
          loginUsername,
          passwordHash,
          mustChangePassword: true,
          status: "active",
        })
      }

      return student.id
    })

    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "school.student_created",
      entityType: "student",
      entityId: studentId,
      afterData: { studentNumber, rollNumber: body.rollNumber },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })

    if (body.draftId) {
      await markDraftSubmitted(school.id, body.draftId, studentId)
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
  const { afterStudentPlacementChange } = await import("../../realtime/chat/chat-hooks")
  afterStudentPlacementChange({ schoolId: school.id, tenantId: school.tenantId, studentId })
  return getStudentDetail(school, studentId, true)
}

export async function updateStudent(
  school: ResolvedSchool,
  adminId: string,
  id: string,
  body: StudentUpdate,
  meta: Meta,
) {
  const current = await getStudentRow(school.id, id)
  if (current.status === "archived") {
    throw new ApiError(409, "STUDENT_ARCHIVED", "Archived students cannot be edited.")
  }
  let photoKey = current.photoObjectKey
  if (body.photoUploadId !== undefined) {
    photoKey = body.photoUploadId ? await verifyStudentPhotoUpload(school.id, body.photoUploadId) : null
  }
  const firstName = body.firstName ?? current.firstName
  const middleName = body.middleName !== undefined ? body.middleName : current.middleName
  const lastName = body.lastName ?? current.lastName
  const next = {
    admissionNumber:
      body.admissionNumber !== undefined ? body.admissionNumber?.trim() || null : current.admissionNumber,
    firstName,
    middleName,
    lastName,
    displayName: displayName(firstName, middleName, lastName),
    dateOfBirth: body.dateOfBirth ?? current.dateOfBirth,
    gender: body.gender !== undefined ? body.gender : current.gender,
    bloodGroup: body.bloodGroup !== undefined ? body.bloodGroup : current.bloodGroup,
    photoObjectKey: photoKey,
    nationality: body.nationality !== undefined ? body.nationality : current.nationality,
    motherTongue: body.motherTongue !== undefined ? body.motherTongue : current.motherTongue,
    previousSchool: body.previousSchool !== undefined ? body.previousSchool : current.previousSchool,
    internalNotes: body.internalNotes !== undefined ? body.internalNotes : current.internalNotes,
    addressLine1: body.addressLine1 ?? current.addressLine1,
    addressLine2: body.addressLine2 !== undefined ? body.addressLine2 : current.addressLine2,
    city: body.city ?? current.city,
    state: body.state ?? current.state,
    postalCode: body.postalCode ?? current.postalCode,
    country: body.country ?? current.country,
    casteCategory: body.casteCategory !== undefined ? body.casteCategory : current.casteCategory,
    casteSubcategory: body.casteSubcategory !== undefined ? body.casteSubcategory : current.casteSubcategory,
    community: body.community !== undefined ? body.community : current.community,
    status: body.status ?? current.status,
  }
  const db = getDb()
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .update(students)
        .set({ ...next, updatedAt: new Date() })
        .where(and(eq(students.id, id), eq(students.schoolId, school.id)))
        .returning()
      if (!row) {
        throw new ApiError(404, "NOT_FOUND", "The student was not found.")
      }

      if (body.academicYearId && body.gradeId && body.sectionId && body.rollNumber) {
        const rollNumber = body.rollNumber.trim()
        await assertPlacement(school.id, body.academicYearId, body.gradeId, body.sectionId)
        await assertRollAvailable(school.id, body.academicYearId, body.sectionId, rollNumber, id)
        const [enrollment] = await tx
          .select()
          .from(studentEnrollments)
          .where(
            and(
              eq(studentEnrollments.schoolId, school.id),
              eq(studentEnrollments.studentId, id),
              eq(studentEnrollments.status, "active"),
            ),
          )
          .orderBy(desc(studentEnrollments.createdAt))
          .limit(1)
        if (enrollment) {
          await tx
            .update(studentEnrollments)
            .set({
              academicYearId: body.academicYearId,
              gradeId: body.gradeId,
              sectionId: body.sectionId,
              rollNumber,
              updatedAt: new Date(),
            })
            .where(eq(studentEnrollments.id, enrollment.id))
        } else {
          await tx.insert(studentEnrollments).values({
            schoolId: school.id,
            studentId: id,
            academicYearId: body.academicYearId,
            gradeId: body.gradeId,
            sectionId: body.sectionId,
            rollNumber,
          })
        }
      }

      if (body.guardians) {
        const existing = await tx
          .select({ id: guardianRelationships.id })
          .from(guardianRelationships)
          .where(
            and(
              eq(guardianRelationships.schoolId, school.id),
              eq(guardianRelationships.studentId, id),
              eq(guardianRelationships.status, "active"),
            ),
          )
        const kept = new Set<string>()
        const primaryIndex = body.guardians.findIndex((g) => g.isPrimary)
        const primaryGuardianIndex = primaryIndex >= 0 ? primaryIndex : 0

        for (let index = 0; index < body.guardians.length; index++) {
          const guardian = body.guardians[index]!
          if (guardian.relationshipId) {
            const [rel] = await tx
              .select()
              .from(guardianRelationships)
              .where(
                and(
                  eq(guardianRelationships.id, guardian.relationshipId),
                  eq(guardianRelationships.schoolId, school.id),
                  eq(guardianRelationships.studentId, id),
                ),
              )
              .limit(1)
            if (!rel) {
              throw new ApiError(404, "NOT_FOUND", "A parent/guardian link was not found.")
            }
            await tx
              .update(parentProfiles)
              .set({
                fullName: guardian.fullName,
                phone: guardian.phone.trim(),
                phoneAlt: guardian.phoneAlt?.trim() || null,
                email: guardian.email?.trim() || null,
                occupation: guardian.occupation?.trim() || null,
                updatedAt: new Date(),
              })
              .where(and(eq(parentProfiles.schoolId, school.id), eq(parentProfiles.id, rel.parentProfileId)))
            await tx
              .update(guardianRelationships)
              .set({
                relationshipType: guardian.relationshipType,
                isPrimary: index === primaryGuardianIndex,
                isEmergencyContact: guardian.isEmergencyContact ?? false,
                status: "active",
                updatedAt: new Date(),
              })
              .where(eq(guardianRelationships.id, rel.id))
            kept.add(rel.id)
            continue
          }

          let parentId = guardian.linkParentProfileId
          if (parentId) {
            const [linked] = await tx
              .select({ id: parentProfiles.id })
              .from(parentProfiles)
              .where(and(eq(parentProfiles.schoolId, school.id), eq(parentProfiles.id, parentId)))
              .limit(1)
            if (!linked) {
              throw new ApiError(404, "NOT_FOUND", "The parent profile was not found.")
            }
          } else {
            const [existingParent] = await tx
              .select()
              .from(parentProfiles)
              .where(and(eq(parentProfiles.schoolId, school.id), eq(parentProfiles.phone, guardian.phone.trim())))
              .limit(1)
            if (existingParent) {
              parentId = existingParent.id
              await tx
                .update(parentProfiles)
                .set({
                  fullName: guardian.fullName,
                  phoneAlt: guardian.phoneAlt?.trim() || null,
                  email: guardian.email?.trim() || null,
                  occupation: guardian.occupation?.trim() || null,
                  updatedAt: new Date(),
                })
                .where(eq(parentProfiles.id, existingParent.id))
            } else {
              const [createdParent] = await tx
                .insert(parentProfiles)
                .values({
                  schoolId: school.id,
                  fullName: guardian.fullName,
                  phone: guardian.phone.trim(),
                  phoneAlt: guardian.phoneAlt?.trim() || null,
                  email: guardian.email?.trim() || null,
                  occupation: guardian.occupation?.trim() || null,
                })
                .returning()
              parentId = createdParent!.id
            }
          }
          const [createdRel] = await tx
            .insert(guardianRelationships)
            .values({
              schoolId: school.id,
              studentId: id,
              parentProfileId: parentId!,
              relationshipType: guardian.relationshipType,
              isPrimary: index === primaryGuardianIndex,
              isEmergencyContact: guardian.isEmergencyContact ?? false,
            })
            .returning()
          kept.add(createdRel!.id)
        }

        for (const row of existing) {
          if (!kept.has(row.id)) {
            await tx
              .update(guardianRelationships)
              .set({ status: "inactive", updatedAt: new Date() })
              .where(eq(guardianRelationships.id, row.id))
          }
        }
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
    action: "school.student_updated",
    entityType: "student",
    entityId: id,
    beforeData: { studentNumber: current.studentNumber, status: current.status },
    afterData: { displayName: next.displayName },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  const { afterStudentPlacementChange } = await import("../../realtime/chat/chat-hooks")
  afterStudentPlacementChange({ schoolId: school.id, tenantId: school.tenantId, studentId: id })
  return getStudentDetail(school, id, true)
}

export async function archiveStudent(school: ResolvedSchool, adminId: string, id: string, meta: Meta) {
  const current = await getStudentRow(school.id, id)
  if (current.status === "archived") {
    return getStudentDetail(school, id, true)
  }
  const db = getDb()
  await db
    .update(students)
    .set({ status: "archived", updatedAt: new Date() })
    .where(and(eq(students.id, id), eq(students.schoolId, school.id)))
  await db
    .update(studentEnrollments)
    .set({ status: "archived", updatedAt: new Date() })
    .where(and(eq(studentEnrollments.studentId, id), eq(studentEnrollments.schoolId, school.id), eq(studentEnrollments.status, "active")))
  await db
    .update(studentAccounts)
    .set({ status: "disabled", updatedAt: new Date() })
    .where(and(eq(studentAccounts.studentId, id), eq(studentAccounts.schoolId, school.id)))
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.student_archived",
    entityType: "student",
    entityId: id,
    beforeData: { status: current.status },
    afterData: { status: "archived" },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getStudentDetail(school, id, true)
}

export async function setPortalAccountStatus(
  school: ResolvedSchool,
  adminId: string,
  studentId: string,
  status: "active" | "disabled",
  meta: Meta,
) {
  await getStudentRow(school.id, studentId)
  const db = getDb()
  const [row] = await db
    .update(studentAccounts)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(studentAccounts.schoolId, school.id), eq(studentAccounts.studentId, studentId)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "No portal account exists for this student.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: status === "active" ? "school.student_account_activated" : "school.student_account_disabled",
    entityType: "student_account",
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
  studentId: string,
  meta: Meta,
) {
  const student = await getStudentRow(school.id, studentId)
  const passwordHash = await hashInitialStudentPassword(student.dateOfBirth)
  const db = getDb()
  const [row] = await db
    .update(studentAccounts)
    .set({ passwordHash, mustChangePassword: true, updatedAt: new Date() })
    .where(and(eq(studentAccounts.schoolId, school.id), eq(studentAccounts.studentId, studentId)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "No portal account exists for this student.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.student_account_reset_initiated",
    entityType: "student_account",
    entityId: row.id,
    afterData: { mustChangePassword: true },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { mustChangePassword: true }
}

export async function provisionPortalAccount(
  school: ResolvedSchool,
  adminId: string,
  studentId: string,
  meta: Meta,
) {
  const student = await getStudentRow(school.id, studentId)
  const db = getDb()
  const [existing] = await db
    .select({ id: studentAccounts.id })
    .from(studentAccounts)
    .where(and(eq(studentAccounts.schoolId, school.id), eq(studentAccounts.studentId, studentId)))
    .limit(1)
  if (existing) {
    throw new ApiError(409, "ACCOUNT_EXISTS", "A portal account already exists for this student.")
  }
  const [enrollment] = await db
    .select({ rollNumber: studentEnrollments.rollNumber })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.studentId, studentId),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .orderBy(desc(studentEnrollments.createdAt))
    .limit(1)
  if (!enrollment) {
    throw new ApiError(400, "NO_ENROLLMENT", "Assign an active enrollment before provisioning an account.")
  }
  const passwordHash = await hashInitialStudentPassword(student.dateOfBirth)
  const [row] = await db.transaction(async (tx) => {
    const loginUsername = await allocatePortalLoginUsername(tx, school.id, school.schoolCode)
    const [created] = await tx
      .insert(studentAccounts)
      .values({
        schoolId: school.id,
        studentId,
        loginUsername,
        passwordHash,
        mustChangePassword: true,
        status: "active",
      })
      .returning()
    return created
  })
  if (!row) {
    throw new ApiError(500, "INTERNAL_ERROR", "The portal account could not be created.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.student_account_provisioned",
    entityType: "student_account",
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