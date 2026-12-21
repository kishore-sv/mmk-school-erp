import { and, asc, count, desc, eq, ilike, inArray, ne, or } from "drizzle-orm"

import { getDb, type Database } from "../../../db"
import {
  academicYears,
  grades,
  guardianRelationships,
  parentAccounts,
  parentProfiles,
  schoolParentCounters,
  sections,
  studentEnrollments,
  students,
} from "../../../db/schema"
import { logDevPortalCredentials } from "../../../lib/dev-credential-log"
import { mapKnownRequestError } from "../../../lib/map-request-error"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { allocatePortalLoginUsername } from "../portal/portal-login-username"
import {
  hashInitialParentPasswordFromChildDob,
  initialParentPasswordPlaintextFromChildDob,
} from "./parent-credentials"
import { markDraftSubmitted } from "./parent-drafts.service"
import { verifyParentPhotoUpload } from "./parent-photos.service"
import type {
  LinkedStudentInput,
  ParentCreate,
  ParentDirectoryQuery,
  ParentLinkUpdate,
  ParentStudentSearchQuery,
  ParentUpdate,
} from "./parents.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

function resolveFullName(input: {
  fullName?: string
  firstName?: string | null
  middleName?: string | null
  lastName?: string | null
}) {
  if (input.fullName?.trim()) {
    return input.fullName.trim()
  }
  return [input.firstName?.trim(), input.middleName?.trim() || null, input.lastName?.trim()]
    .filter(Boolean)
    .join(" ")
}

async function allocateParentNumber(schoolId: string) {
  const db = getDb()
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(schoolParentCounters)
      .where(eq(schoolParentCounters.schoolId, schoolId))
      .limit(1)
    if (!row) {
      await tx.insert(schoolParentCounters).values({ schoolId, nextNumber: 2 })
      return `P-${"1".padStart(6, "0")}`
    }
    const current = row.nextNumber
    await tx
      .update(schoolParentCounters)
      .set({ nextNumber: current + 1 })
      .where(eq(schoolParentCounters.schoolId, schoolId))
    return `P-${String(current).padStart(6, "0")}`
  })
}

async function getParentRow(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(parentProfiles)
    .where(and(eq(parentProfiles.schoolId, schoolId), eq(parentProfiles.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The parent was not found.")
  }
  return row
}

async function assertStudentBelongs(schoolId: string, studentId: string) {
  const [row] = await getDb()
    .select({ id: students.id })
    .from(students)
    .where(
      and(eq(students.schoolId, schoolId), eq(students.id, studentId), ne(students.status, "archived")),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The student was not found.")
  }
}

async function loadStudentDateOfBirth(schoolId: string, studentId: string, tx: Pick<Database, "select">) {
  const [row] = await tx
    .select({ dateOfBirth: students.dateOfBirth })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)))
    .limit(1)
  if (!row?.dateOfBirth) {
    throw new ApiError(400, "INVALID_DOB", "The linked student must have a date of birth on file.")
  }
  return row.dateOfBirth
}

async function firstLinkedChildDob(schoolId: string, parentId: string, db = getDb()) {
  const [row] = await db
    .select({ dateOfBirth: students.dateOfBirth })
    .from(guardianRelationships)
    .innerJoin(students, eq(students.id, guardianRelationships.studentId))
    .where(
      and(
        eq(guardianRelationships.schoolId, schoolId),
        eq(guardianRelationships.parentProfileId, parentId),
        eq(guardianRelationships.status, "active"),
      ),
    )
    .orderBy(asc(guardianRelationships.createdAt))
    .limit(1)
  if (!row?.dateOfBirth) {
    throw new ApiError(
      400,
      "NO_LINKED_STUDENT",
      "Link at least one student with a date of birth before provisioning a parent portal account.",
    )
  }
  return row.dateOfBirth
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
    throw new ApiError(400, "NO_ACTIVE_YEAR", "Activate an academic year before searching students.")
  }
  return active
}

export async function searchStudentsForParentLink(school: ResolvedSchool, query: ParentStudentSearchQuery) {
  const year = await resolveAcademicYearId(school.id, query.academicYearId)
  const db = getDb()
  const pattern = `%${query.q.replace(/[%_]/g, "")}%`
  const rows = await db
    .select({
      student: students,
      enrollment: studentEnrollments,
      gradeName: grades.name,
      sectionName: sections.name,
    })
    .from(students)
    .innerJoin(
      studentEnrollments,
      and(
        eq(studentEnrollments.studentId, students.id),
        eq(studentEnrollments.academicYearId, year.id),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(
      and(
        eq(students.schoolId, school.id),
        eq(students.status, "active"),
        or(
          ilike(students.displayName, pattern),
          ilike(students.studentNumber, pattern),
          ilike(studentEnrollments.rollNumber, pattern),
        )!,
      ),
    )
    .orderBy(asc(students.displayName))
    .limit(query.limit)

  return {
    students: rows.map((row) => ({
      id: row.student.id,
      studentNumber: row.student.studentNumber,
      displayName: row.student.displayName,
      rollNumber: row.enrollment.rollNumber,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      academicYearId: year.id,
    })),
    academicYearId: year.id,
  }
}

export async function listParents(school: ResolvedSchool, query: ParentDirectoryQuery) {
  const db = getDb()
  const filters = [eq(parentProfiles.schoolId, school.id)]
  if (query.status) {
    filters.push(eq(parentProfiles.status, query.status))
  } else {
    filters.push(eq(parentProfiles.status, "active"))
  }

  let parentIdsFromStudentSearch: string[] | null = null
  if (query.q) {
    const pattern = `%${query.q.replace(/[%_]/g, "")}%`
    const parentFieldMatch = await db
      .select({ id: parentProfiles.id })
      .from(parentProfiles)
      .where(
        and(
          ...filters,
          or(
            ilike(parentProfiles.fullName, pattern),
            ilike(parentProfiles.parentNumber, pattern),
            ilike(parentProfiles.phone, pattern),
            ilike(parentProfiles.email, pattern),
          )!,
        ),
      )

    const linkMatches = await db
      .select({ parentProfileId: guardianRelationships.parentProfileId })
      .from(guardianRelationships)
      .innerJoin(students, eq(students.id, guardianRelationships.studentId))
      .leftJoin(
        studentEnrollments,
        and(
          eq(studentEnrollments.studentId, students.id),
          eq(studentEnrollments.status, "active"),
        ),
      )
      .where(
        and(
          eq(guardianRelationships.schoolId, school.id),
          eq(guardianRelationships.status, "active"),
          or(
            ilike(students.displayName, pattern),
            ilike(students.studentNumber, pattern),
            ilike(studentEnrollments.rollNumber, pattern),
          )!,
        ),
      )

    const idSet = new Set([
      ...parentFieldMatch.map((r) => r.id),
      ...linkMatches.map((r) => r.parentProfileId),
    ])
    parentIdsFromStudentSearch = [...idSet]
    if (parentIdsFromStudentSearch.length === 0) {
      return {
        parents: [],
        pagination: { page: query.page, pageSize: query.pageSize, total: 0, totalPages: 1 },
      }
    }
    filters.push(inArray(parentProfiles.id, parentIdsFromStudentSearch))
  }

  const whereClause = and(...filters)
  const countRow = await db.select({ total: count() }).from(parentProfiles).where(whereClause)
  const total = Number(countRow[0]?.total ?? 0)
  const offset = (query.page - 1) * query.pageSize
  const direction = query.direction === "desc" ? desc : asc
  const orderBy =
    query.sort === "parentNumber"
      ? direction(parentProfiles.parentNumber)
      : query.sort === "created"
        ? direction(parentProfiles.createdAt)
        : direction(parentProfiles.fullName)

  const rows = await db
    .select()
    .from(parentProfiles)
    .where(whereClause)
    .orderBy(orderBy)
    .limit(query.pageSize)
    .offset(offset)

  const parentIds = rows.map((row) => row.id)
  const portalAccounts =
    parentIds.length > 0
      ? await db
          .select({
            parentProfileId: parentAccounts.parentProfileId,
            loginUsername: parentAccounts.loginUsername,
          })
          .from(parentAccounts)
          .where(
            and(eq(parentAccounts.schoolId, school.id), inArray(parentAccounts.parentProfileId, parentIds)),
          )
      : []
  const portalUsernameByParent = new Map(portalAccounts.map((row) => [row.parentProfileId, row.loginUsername]))

  const studentLinks =
    parentIds.length > 0
      ? await db
          .select({
            parentProfileId: guardianRelationships.parentProfileId,
            studentId: students.id,
            studentName: students.displayName,
            studentNumber: students.studentNumber,
            createdAt: guardianRelationships.createdAt,
          })
          .from(guardianRelationships)
          .innerJoin(students, eq(students.id, guardianRelationships.studentId))
          .where(
            and(
              eq(guardianRelationships.schoolId, school.id),
              inArray(guardianRelationships.parentProfileId, parentIds),
              eq(guardianRelationships.status, "active"),
            ),
          )
          .orderBy(asc(guardianRelationships.createdAt))
      : []
  const linksByParent = new Map<string, typeof studentLinks>()
  for (const link of studentLinks) {
    const existing = linksByParent.get(link.parentProfileId) ?? []
    existing.push(link)
    linksByParent.set(link.parentProfileId, existing)
  }

  const items = await Promise.all(
    rows.map(async (row) => {
      const links = linksByParent.get(row.id) ?? []
      return {
        id: row.id,
        parentNumber: row.parentNumber,
        fullName: row.fullName,
        phone: row.phone,
        email: row.email,
        status: row.status,
        portalLoginUsername: portalUsernameByParent.get(row.id) ?? null,
        linkedStudentCount: links.length,
        linkedStudentsPreview: links.slice(0, 3).map((link) => ({
          studentId: link.studentId,
          studentName: link.studentName,
          studentNumber: link.studentNumber,
        })),
        photoUrl: await assetUrl(row.photoObjectKey),
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }
    }),
  )

  const totalPages = Math.max(1, Math.ceil(total / query.pageSize))
  return {
    parents: items,
    pagination: { page: query.page, pageSize: query.pageSize, total, totalPages },
  }
}

async function loadLinkedStudentsDetail(schoolId: string, parentId: string) {
  const db = getDb()
  const links = await db
    .select({
      relationship: guardianRelationships,
      student: students,
      enrollment: studentEnrollments,
      gradeName: grades.name,
      sectionName: sections.name,
      yearName: academicYears.name,
    })
    .from(guardianRelationships)
    .innerJoin(students, eq(students.id, guardianRelationships.studentId))
    .leftJoin(
      studentEnrollments,
      and(
        eq(studentEnrollments.studentId, students.id),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .leftJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .leftJoin(academicYears, eq(academicYears.id, studentEnrollments.academicYearId))
    .where(and(eq(guardianRelationships.schoolId, schoolId), eq(guardianRelationships.parentProfileId, parentId)))
    .orderBy(desc(guardianRelationships.createdAt))

  return links.map((row) => ({
    relationshipId: row.relationship.id,
    relationshipType: row.relationship.relationshipType,
    isPrimary: row.relationship.isPrimary,
    isEmergencyContact: row.relationship.isEmergencyContact,
    status: row.relationship.status,
    student: {
      id: row.student.id,
      studentNumber: row.student.studentNumber,
      displayName: row.student.displayName,
      status: row.student.status,
    },
    placement: row.enrollment
      ? {
          enrollmentId: row.enrollment.id,
          academicYearId: row.enrollment.academicYearId,
          academicYearName: row.yearName,
          gradeId: row.enrollment.gradeId,
          gradeName: row.gradeName,
          sectionId: row.enrollment.sectionId,
          sectionName: row.sectionName,
          rollNumber: row.enrollment.rollNumber,
        }
      : null,
  }))
}

export async function getParentDetail(school: ResolvedSchool, id: string) {
  const row = await getParentRow(school.id, id)
  const db = getDb()
  const [account] = await db
    .select({
      id: parentAccounts.id,
      loginUsername: parentAccounts.loginUsername,
      status: parentAccounts.status,
      mustChangePassword: parentAccounts.mustChangePassword,
      lastLoginAt: parentAccounts.lastLoginAt,
      provisionedAt: parentAccounts.provisionedAt,
    })
    .from(parentAccounts)
    .where(and(eq(parentAccounts.schoolId, school.id), eq(parentAccounts.parentProfileId, id)))
    .limit(1)

  return {
    parent: {
      id: row.id,
      parentNumber: row.parentNumber,
      firstName: row.firstName,
      middleName: row.middleName,
      lastName: row.lastName,
      fullName: row.fullName,
      dateOfBirth: row.dateOfBirth,
      gender: row.gender,
      phone: row.phone,
      phoneAlt: row.phoneAlt,
      email: row.email,
      occupation: row.occupation,
      address: {
        line1: row.addressLine1,
        line2: row.addressLine2,
        city: row.city,
        state: row.state,
        postalCode: row.postalCode,
        country: row.country,
      },
      status: row.status,
      photoUrl: await assetUrl(row.photoObjectKey),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    linkedStudents: await loadLinkedStudentsDetail(school.id, id),
    portalAccount: account
      ? {
          ...account,
          lastLoginAt: account.lastLoginAt?.toISOString() ?? null,
          provisionedAt: account.provisionedAt.toISOString(),
        }
      : null,
  }
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0]

async function insertStudentLinks(schoolId: string, parentId: string, links: LinkedStudentInput[], tx: Tx) {
  const primaryIndex = links.findIndex((l) => l.isPrimary)
  const primaryLinkIndex = primaryIndex >= 0 ? primaryIndex : 0
  for (let index = 0; index < links.length; index++) {
    const link = links[index]!
    await assertStudentBelongs(schoolId, link.studentId)
    const [existing] = await tx
      .select({ id: guardianRelationships.id })
      .from(guardianRelationships)
      .where(
        and(
          eq(guardianRelationships.schoolId, schoolId),
          eq(guardianRelationships.parentProfileId, parentId),
          eq(guardianRelationships.studentId, link.studentId),
          eq(guardianRelationships.status, "active"),
        ),
      )
      .limit(1)
    if (existing) {
      throw new ApiError(409, "LINK_EXISTS", "This parent is already linked to one of the selected students.")
    }
    await tx.insert(guardianRelationships).values({
      schoolId,
      studentId: link.studentId,
      parentProfileId: parentId,
      relationshipType: link.relationshipType,
      isPrimary: index === primaryLinkIndex,
      isEmergencyContact: link.isEmergencyContact ?? false,
      status: "active",
    })
  }
}

export async function createParent(
  school: ResolvedSchool,
  adminId: string,
  body: ParentCreate,
  meta: Meta,
) {
  for (const link of body.linkedStudents) {
    await assertStudentBelongs(school.id, link.studentId)
  }
  let photoKey: string | null = null
  if (body.photoUploadId) {
    photoKey = await verifyParentPhotoUpload(school.id, body.photoUploadId)
  }
  const parentNumber = await allocateParentNumber(school.id)
  const fullName = resolveFullName(body)

  const db = getDb()
  let parentId = ""
  let tempPassword: string | null = null
  let provisionedLoginUsername: string | null = null
  try {
    parentId = await db.transaction(async (tx) => {
      const [parent] = await tx
        .insert(parentProfiles)
        .values({
          schoolId: school.id,
          parentNumber,
          firstName: body.firstName?.trim() || null,
          middleName: body.middleName?.trim() || null,
          lastName: body.lastName?.trim() || null,
          fullName,
          dateOfBirth: body.dateOfBirth ?? null,
          gender: body.gender ?? null,
          photoObjectKey: photoKey,
          phone: body.phone.trim(),
          phoneAlt: body.phoneAlt?.trim() || null,
          email: body.email?.trim() || null,
          occupation: body.occupation?.trim() || null,
          addressLine1: body.addressLine1?.trim() || null,
          addressLine2: body.addressLine2?.trim() || null,
          city: body.city?.trim() || null,
          state: body.state?.trim() || null,
          postalCode: body.postalCode?.trim() || null,
          country: body.country?.trim() || null,
        })
        .returning()
      if (!parent) {
        throw new ApiError(500, "INTERNAL_ERROR", "The parent could not be created.")
      }

      await insertStudentLinks(school.id, parent.id, body.linkedStudents, tx)

      if (body.enablePortalAccount ?? true) {
        if (!body.linkedStudents.length) {
          throw new ApiError(400, "NO_LINKED_STUDENT", "Link at least one student to create a parent portal account.")
        }
        const childDob = await firstLinkedChildDob(school.id, parent.id, tx)
        const loginUsername = await allocatePortalLoginUsername(tx, school.id, school.schoolCode)
        provisionedLoginUsername = loginUsername
        const passwordHash = await hashInitialParentPasswordFromChildDob(childDob)
        tempPassword = initialParentPasswordPlaintextFromChildDob(childDob)
        await tx.insert(parentAccounts).values({
          schoolId: school.id,
          parentProfileId: parent.id,
          loginUsername,
          passwordHash,
          mustChangePassword: true,
          status: "active",
        })
      }

      return parent.id
    })

    if (tempPassword && provisionedLoginUsername) {
      logDevPortalCredentials("PARENT ACCOUNT CREATED", {
        schoolCode: school.schoolCode,
        displayName: fullName,
        loginIdentifier: provisionedLoginUsername,
        temporaryPassword: tempPassword,
      })
    }

    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "school.parent_created",
      entityType: "parent_profile",
      entityId: parentId,
      afterData: { parentNumber },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })

    if (body.draftId) {
      await markDraftSubmitted(school.id, body.draftId, parentId)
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
  const { afterParentGuardianChange } = await import("../../realtime/chat/chat-hooks")
  afterParentGuardianChange({ schoolId: school.id, tenantId: school.tenantId, parentProfileId: parentId })
  return getParentDetail(school, parentId)
}

export async function updateParent(
  school: ResolvedSchool,
  adminId: string,
  id: string,
  body: ParentUpdate,
  meta: Meta,
) {
  const current = await getParentRow(school.id, id)
  if (current.status === "archived") {
    throw new ApiError(409, "PARENT_ARCHIVED", "Archived parents cannot be edited.")
  }
  let photoKey = current.photoObjectKey
  if (body.photoUploadId !== undefined) {
    photoKey = body.photoUploadId ? await verifyParentPhotoUpload(school.id, body.photoUploadId) : null
  }

  const phone = body.phone?.trim() ?? current.phone
  const fullName = body.fullName?.trim()
    ? body.fullName.trim()
    : resolveFullName({
        firstName: body.firstName !== undefined ? body.firstName : current.firstName,
        middleName: body.middleName !== undefined ? body.middleName : current.middleName,
        lastName: body.lastName !== undefined ? body.lastName : current.lastName,
        fullName: current.fullName,
      })

  const db = getDb()
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .update(parentProfiles)
        .set({
          firstName: body.firstName !== undefined ? body.firstName : current.firstName,
          middleName: body.middleName !== undefined ? body.middleName : current.middleName,
          lastName: body.lastName !== undefined ? body.lastName : current.lastName,
          fullName,
          dateOfBirth: body.dateOfBirth !== undefined ? body.dateOfBirth : current.dateOfBirth,
          gender: body.gender !== undefined ? body.gender : current.gender,
          photoObjectKey: photoKey,
          phone,
          phoneAlt: body.phoneAlt !== undefined ? body.phoneAlt?.trim() || null : current.phoneAlt,
          email: body.email !== undefined ? body.email?.trim() || null : current.email,
          occupation: body.occupation !== undefined ? body.occupation : current.occupation,
          addressLine1: body.addressLine1 !== undefined ? body.addressLine1 : current.addressLine1,
          addressLine2: body.addressLine2 !== undefined ? body.addressLine2 : current.addressLine2,
          city: body.city !== undefined ? body.city : current.city,
          state: body.state !== undefined ? body.state : current.state,
          postalCode: body.postalCode !== undefined ? body.postalCode : current.postalCode,
          country: body.country !== undefined ? body.country : current.country,
          status: body.status ?? current.status,
          updatedAt: new Date(),
        })
        .where(and(eq(parentProfiles.id, id), eq(parentProfiles.schoolId, school.id)))
        .returning()
      if (!row) {
        throw new ApiError(404, "NOT_FOUND", "The parent was not found.")
      }

      if (body.linkedStudents) {
        const existing = await tx
          .select({ id: guardianRelationships.id, studentId: guardianRelationships.studentId })
          .from(guardianRelationships)
          .where(
            and(
              eq(guardianRelationships.schoolId, school.id),
              eq(guardianRelationships.parentProfileId, id),
              eq(guardianRelationships.status, "active"),
            ),
          )
        const kept = new Set<string>()
        const primaryIndex = body.linkedStudents.findIndex((l) => l.isPrimary)
        const primaryLinkIndex = primaryIndex >= 0 ? primaryIndex : 0

        for (let index = 0; index < body.linkedStudents.length; index++) {
          const link = body.linkedStudents[index]!
          await assertStudentBelongs(school.id, link.studentId)
          if (link.relationshipId) {
            const [rel] = await tx
              .select()
              .from(guardianRelationships)
              .where(
                and(
                  eq(guardianRelationships.id, link.relationshipId),
                  eq(guardianRelationships.parentProfileId, id),
                  eq(guardianRelationships.schoolId, school.id),
                ),
              )
              .limit(1)
            if (!rel) {
              throw new ApiError(404, "NOT_FOUND", "A student link was not found.")
            }
            await tx
              .update(guardianRelationships)
              .set({
                relationshipType: link.relationshipType,
                isPrimary: index === primaryLinkIndex,
                isEmergencyContact: link.isEmergencyContact ?? false,
                status: "active",
                updatedAt: new Date(),
              })
              .where(eq(guardianRelationships.id, rel.id))
            kept.add(rel.id)
            continue
          }

          const [duplicate] = await tx
            .select({ id: guardianRelationships.id })
            .from(guardianRelationships)
            .where(
              and(
                eq(guardianRelationships.schoolId, school.id),
                eq(guardianRelationships.parentProfileId, id),
                eq(guardianRelationships.studentId, link.studentId),
                eq(guardianRelationships.status, "active"),
              ),
            )
            .limit(1)
          if (duplicate) {
            await tx
              .update(guardianRelationships)
              .set({
                relationshipType: link.relationshipType,
                isPrimary: index === primaryLinkIndex,
                isEmergencyContact: link.isEmergencyContact ?? false,
                updatedAt: new Date(),
              })
              .where(eq(guardianRelationships.id, duplicate.id))
            kept.add(duplicate.id)
          } else {
            const [created] = await tx
              .insert(guardianRelationships)
              .values({
                schoolId: school.id,
                studentId: link.studentId,
                parentProfileId: id,
                relationshipType: link.relationshipType,
                isPrimary: index === primaryLinkIndex,
                isEmergencyContact: link.isEmergencyContact ?? false,
                status: "active",
              })
              .returning()
            kept.add(created!.id)
          }
        }

        for (const rel of existing) {
          if (!kept.has(rel.id)) {
            await tx
              .update(guardianRelationships)
              .set({ status: "inactive", updatedAt: new Date() })
              .where(eq(guardianRelationships.id, rel.id))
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
    action: "school.parent_updated",
    entityType: "parent_profile",
    entityId: id,
    beforeData: { parentNumber: current.parentNumber },
    afterData: { fullName },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getParentDetail(school, id)
}

export async function archiveParent(school: ResolvedSchool, adminId: string, id: string, meta: Meta) {
  const current = await getParentRow(school.id, id)
  if (current.status === "archived") {
    return getParentDetail(school, id)
  }
  const db = getDb()
  await db
    .update(parentProfiles)
    .set({ status: "archived", updatedAt: new Date() })
    .where(and(eq(parentProfiles.id, id), eq(parentProfiles.schoolId, school.id)))
  await db
    .update(guardianRelationships)
    .set({ status: "inactive", updatedAt: new Date() })
    .where(
      and(
        eq(guardianRelationships.parentProfileId, id),
        eq(guardianRelationships.schoolId, school.id),
        eq(guardianRelationships.status, "active"),
      ),
    )
  await db
    .update(parentAccounts)
    .set({ status: "disabled", updatedAt: new Date() })
    .where(and(eq(parentAccounts.parentProfileId, id), eq(parentAccounts.schoolId, school.id)))
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.parent_archived",
    entityType: "parent_profile",
    entityId: id,
    beforeData: { status: current.status },
    afterData: { status: "archived" },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getParentDetail(school, id)
}

export async function unlinkStudent(
  school: ResolvedSchool,
  adminId: string,
  parentId: string,
  relationshipId: string,
  meta: Meta,
) {
  await getParentRow(school.id, parentId)
  const db = getDb()
  const [rel] = await db
    .select()
    .from(guardianRelationships)
    .where(
      and(
        eq(guardianRelationships.id, relationshipId),
        eq(guardianRelationships.parentProfileId, parentId),
        eq(guardianRelationships.schoolId, school.id),
      ),
    )
    .limit(1)
  if (!rel) {
    throw new ApiError(404, "NOT_FOUND", "The student link was not found.")
  }
  await db
    .update(guardianRelationships)
    .set({ status: "inactive", updatedAt: new Date() })
    .where(eq(guardianRelationships.id, relationshipId))
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.parent_student_unlinked",
    entityType: "guardian_relationship",
    entityId: relationshipId,
    afterData: { status: "inactive" },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getParentDetail(school, parentId)
}

export async function updateStudentLink(
  school: ResolvedSchool,
  adminId: string,
  parentId: string,
  relationshipId: string,
  body: ParentLinkUpdate,
  meta: Meta,
) {
  await getParentRow(school.id, parentId)
  const db = getDb()
  const [rel] = await db
    .select()
    .from(guardianRelationships)
    .where(
      and(
        eq(guardianRelationships.id, relationshipId),
        eq(guardianRelationships.parentProfileId, parentId),
        eq(guardianRelationships.schoolId, school.id),
      ),
    )
    .limit(1)
  if (!rel) {
    throw new ApiError(404, "NOT_FOUND", "The student link was not found.")
  }
  if (rel.status === "inactive") {
    throw new ApiError(409, "LINK_INACTIVE", "Reactivate the link from the parent update flow.")
  }
  if (body.isPrimary === true) {
    await db
      .update(guardianRelationships)
      .set({ isPrimary: false, updatedAt: new Date() })
      .where(
        and(
          eq(guardianRelationships.parentProfileId, parentId),
          eq(guardianRelationships.schoolId, school.id),
          eq(guardianRelationships.status, "active"),
          ne(guardianRelationships.id, relationshipId),
        ),
      )
  }
  await db
    .update(guardianRelationships)
    .set({
      relationshipType: body.relationshipType ?? rel.relationshipType,
      isPrimary: body.isPrimary ?? rel.isPrimary,
      isEmergencyContact: body.isEmergencyContact ?? rel.isEmergencyContact,
      updatedAt: new Date(),
    })
    .where(eq(guardianRelationships.id, relationshipId))
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.parent_student_link_updated",
    entityType: "guardian_relationship",
    entityId: relationshipId,
    afterData: body,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getParentDetail(school, parentId)
}

export async function provisionPortalAccount(
  school: ResolvedSchool,
  adminId: string,
  parentId: string,
  meta: Meta,
) {
  const parent = await getParentRow(school.id, parentId)
  const db = getDb()
  const [existing] = await db
    .select({ id: parentAccounts.id })
    .from(parentAccounts)
    .where(and(eq(parentAccounts.schoolId, school.id), eq(parentAccounts.parentProfileId, parentId)))
    .limit(1)
  if (existing) {
    throw new ApiError(409, "ACCOUNT_EXISTS", "A portal account already exists for this parent.")
  }
  const childDob = await firstLinkedChildDob(school.id, parentId, db)
  const passwordHash = await hashInitialParentPasswordFromChildDob(childDob)
  const tempPassword = initialParentPasswordPlaintextFromChildDob(childDob)
  const [row] = await db.transaction(async (tx) => {
    const loginUsername = await allocatePortalLoginUsername(tx, school.id, school.schoolCode)
    const [created] = await tx
      .insert(parentAccounts)
      .values({
        schoolId: school.id,
        parentProfileId: parentId,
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
  logDevPortalCredentials("PARENT ACCOUNT CREATED", {
    schoolCode: school.schoolCode,
    displayName: parent.fullName,
    loginIdentifier: row.loginUsername,
    temporaryPassword: tempPassword,
  })
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.parent_account_provisioned",
    entityType: "parent_account",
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
  parentId: string,
  status: "active" | "disabled",
  meta: Meta,
) {
  await getParentRow(school.id, parentId)
  const db = getDb()
  const [row] = await db
    .update(parentAccounts)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(parentAccounts.schoolId, school.id), eq(parentAccounts.parentProfileId, parentId)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "No portal account exists for this parent.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: status === "active" ? "school.parent_account_activated" : "school.parent_account_disabled",
    entityType: "parent_account",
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
  parentId: string,
  meta: Meta,
) {
  const parent = await getParentRow(school.id, parentId)
  const childDob = await firstLinkedChildDob(school.id, parentId)
  const passwordHash = await hashInitialParentPasswordFromChildDob(childDob)
  const tempPassword = initialParentPasswordPlaintextFromChildDob(childDob)
  const db = getDb()
  const [row] = await db
    .update(parentAccounts)
    .set({ passwordHash, mustChangePassword: true, updatedAt: new Date() })
    .where(and(eq(parentAccounts.schoolId, school.id), eq(parentAccounts.parentProfileId, parentId)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "No portal account exists for this parent.")
  }
  logDevPortalCredentials("PARENT PASSWORD RESET", {
    schoolCode: school.schoolCode,
    displayName: parent.fullName,
    loginIdentifier: row.loginUsername,
    temporaryPassword: tempPassword,
  })
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.parent_account_reset_initiated",
    entityType: "parent_account",
    entityId: row.id,
    afterData: { mustChangePassword: true },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { mustChangePassword: true }
}