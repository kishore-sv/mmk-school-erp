import { and, count, desc, eq, inArray, sql } from "drizzle-orm"
import type { z } from "zod"

import { getDb, type Database } from "../../../db"
import {
  admissionApplicationEvents,
  admissionApplications,
  academicYears,
  grades,
  guardianRelationships,
  parentAccounts,
  parentProfiles,
  schoolStudentCounters,
  sections,
  studentAccounts,
  studentEnrollments,
  students,
} from "../../../db/schema"
import { mapKnownRequestError } from "../../../lib/map-request-error"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { allocatePortalLoginUsername } from "../portal/portal-login-username"
import {
  hashInitialParentPasswordFromChildDob,
  initialParentPasswordPlaintextFromChildDob,
} from "../parents/parent-credentials"
import { hashInitialStudentPassword } from "../students/student-credentials"
import { emailParentAboutApplication, notifyAdminsInApp } from "./admission-notifications.service"
import {
  adminDisplayName,
  assertExpectedStatusVersion,
  insertApplicationEvent,
  loadApplicationForSchool,
} from "./admissions.shared"
import type { enrollFromApplicationSchema, enrollmentActivityQuerySchema } from "./admission-enrollment.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }
type EnrollBody = z.infer<typeof enrollFromApplicationSchema>

const DEFAULT_SECTION_CAPACITY = 60
const ENROLLMENT_EVENT_KINDS = ["enrollment_completed", "enrollment_failed"] as const

function displayName(first: string, middle: string | null | undefined, last: string) {
  return [first, middle?.trim() || null, last].filter(Boolean).join(" ")
}

async function allocateStudentNumber(tx: Database, schoolId: string) {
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
  return section
}

async function assertRollAvailable(
  schoolId: string,
  academicYearId: string,
  sectionId: string,
  rollNumber: string,
) {
  const db = getDb()
  const [existing] = await db
    .select({ id: studentEnrollments.id })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.sectionId, sectionId),
        eq(studentEnrollments.rollNumber, rollNumber),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .limit(1)
  if (existing) {
    throw new ApiError(409, "ROLL_TAKEN", "This roll number is already assigned in the selected section.")
  }
}

async function sectionOccupancy(schoolId: string, academicYearId: string, sectionId: string) {
  const [row] = await getDb()
    .select({ total: count() })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.sectionId, sectionId),
        eq(studentEnrollments.status, "active"),
      ),
    )
  return row?.total ?? 0
}

export async function getSectionPlacementInfo(
  school: ResolvedSchool,
  query: { academicYearId: string; sectionId: string },
) {
  const db = getDb()
  const [section] = await db
    .select()
    .from(sections)
    .where(and(eq(sections.schoolId, school.id), eq(sections.id, query.sectionId)))
    .limit(1)
  if (!section || section.academicYearId !== query.academicYearId) {
    throw new ApiError(404, "NOT_FOUND", "The section was not found for this academic year.")
  }
  const occupied = await sectionOccupancy(school.id, query.academicYearId, query.sectionId)
  const capacityConfigured = section.studentCapacity != null
  const capacity = section.studentCapacity ?? DEFAULT_SECTION_CAPACITY
  return {
    sectionId: section.id,
    gradeId: section.gradeId,
    academicYearId: section.academicYearId,
    capacityConfigured,
    capacity: capacityConfigured ? capacity : null,
    occupied,
    available: capacityConfigured ? Math.max(0, capacity - occupied) : null,
    isFull: capacityConfigured ? occupied >= capacity : false,
  }
}

function resolveStudentFields(app: typeof admissionApplications.$inferSelect, body: EnrollBody) {
  const overrides = body.student ?? {}
  const firstName = overrides.firstName?.trim() || app.applicantFirstName
  const lastName = overrides.lastName?.trim() || app.applicantLastName
  const middleName = overrides.middleName?.trim() || null
  const dateOfBirth = overrides.dateOfBirth || app.dateOfBirth
  const addressLine1 = overrides.addressLine1?.trim() || app.addressLine1?.trim() || ""
  const addressLine2 = overrides.addressLine2?.trim() || app.addressLine2?.trim() || null
  const city = overrides.city?.trim() || app.city?.trim() || ""
  const state = overrides.state?.trim() || app.state?.trim() || ""
  const postalCode = overrides.postalCode?.trim() || app.postalCode?.trim() || ""
  const country = overrides.country?.trim() || "India"
  if (!addressLine1 || !city || !state || !postalCode) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Complete the student address before enrollment.",
    )
  }
  return {
    firstName,
    middleName,
    lastName,
    dateOfBirth,
    gender: overrides.gender ?? null,
    previousSchool: overrides.previousSchool?.trim() || app.previousSchool?.trim() || null,
    addressLine1,
    addressLine2,
    city,
    state,
    postalCode,
    country,
  }
}

async function findIdempotentEnrollment(
  schoolId: string,
  applicationId: string,
  clientSubmitKey: string | undefined,
) {
  if (!clientSubmitKey) {
    return null
  }
  const db = getDb()
  const events = await db
    .select()
    .from(admissionApplicationEvents)
    .where(
      and(
        eq(admissionApplicationEvents.schoolId, schoolId),
        eq(admissionApplicationEvents.applicationId, applicationId),
        eq(admissionApplicationEvents.kind, "enrollment_completed"),
      ),
    )
    .orderBy(desc(admissionApplicationEvents.createdAt))
  for (const event of events) {
    if (!event.metadata || typeof event.metadata !== "object") {
      continue
    }
    const meta = event.metadata as Record<string, unknown>
    if (meta.clientSubmitKey === clientSubmitKey && typeof meta.studentId === "string") {
      return meta.studentId
    }
  }
  return null
}

export async function enrollFromApplication(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  body: EnrollBody,
  meta: Meta,
) {
  const app = await loadApplicationForSchool(school, applicationId)

  const priorStudentId = await findIdempotentEnrollment(school.id, applicationId, body.clientSubmitKey)
  if (priorStudentId) {
    return getEnrollmentResult(school, applicationId, priorStudentId)
  }

  if (app.status === "enrolled" && app.enrolledStudentId) {
    throw new ApiError(409, "ALREADY_ENROLLED", "This application has already been enrolled.")
  }
  if (app.status !== "accepted") {
    throw new ApiError(409, "INVALID_STATE", "Only accepted applications can be enrolled.")
  }

  const studentFields = resolveStudentFields(app, body)
  const section = await assertPlacement(school.id, body.academicYearId, body.gradeId, body.sectionId)
  await assertRollAvailable(school.id, body.academicYearId, body.sectionId, body.rollNumber.trim())

  const placement = await getSectionPlacementInfo(school, {
    academicYearId: body.academicYearId,
    sectionId: body.sectionId,
  })
  if (placement.isFull && !body.capacityOverride) {
    throw new ApiError(
      409,
      "SECTION_FULL",
      "The selected section is at capacity. Confirm override to continue.",
    )
  }

  const db = getDb()
  const adminLabel = await adminDisplayName(db, adminId)

  const [parent] = await db
    .select()
    .from(parentProfiles)
    .where(and(eq(parentProfiles.schoolId, school.id), eq(parentProfiles.id, body.parentProfileId)))
    .limit(1)
  if (!parent || parent.status !== "active") {
    throw new ApiError(404, "NOT_FOUND", "The parent profile was not found.")
  }

  let studentId = ""
  let studentNumber = ""
  try {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(admissionApplications)
        .where(and(eq(admissionApplications.schoolId, school.id), eq(admissionApplications.id, applicationId)))
        .limit(1)
      if (!current) {
        throw new ApiError(404, "NOT_FOUND", "Application not found.")
      }
      assertExpectedStatusVersion(current, body.expectedStatusVersion)
      if (current.status === "enrolled") {
        throw new ApiError(409, "ALREADY_ENROLLED", "This application has already been enrolled.")
      }
      if (current.status !== "accepted") {
        throw new ApiError(409, "INVALID_STATE", "Only accepted applications can be enrolled.")
      }

      studentNumber = await allocateStudentNumber(tx, school.id)
      const [student] = await tx
        .insert(students)
        .values({
          schoolId: school.id,
          studentNumber,
          admissionNumber: body.admissionNumber?.trim() || null,
          firstName: studentFields.firstName,
          middleName: studentFields.middleName,
          lastName: studentFields.lastName,
          displayName: displayName(studentFields.firstName, studentFields.middleName, studentFields.lastName),
          dateOfBirth: studentFields.dateOfBirth,
          gender: studentFields.gender,
          previousSchool: studentFields.previousSchool,
          addressLine1: studentFields.addressLine1,
          addressLine2: studentFields.addressLine2,
          city: studentFields.city,
          state: studentFields.state,
          postalCode: studentFields.postalCode,
          country: studentFields.country,
        })
        .returning()
      if (!student) {
        throw new ApiError(500, "INTERNAL_ERROR", "The student could not be created.")
      }
      studentId = student.id

      await tx.insert(studentEnrollments).values({
        schoolId: school.id,
        studentId: student.id,
        academicYearId: body.academicYearId,
        gradeId: body.gradeId,
        sectionId: body.sectionId,
        rollNumber: body.rollNumber.trim(),
      })

      await tx.insert(guardianRelationships).values({
        schoolId: school.id,
        studentId: student.id,
        parentProfileId: body.parentProfileId,
        relationshipType: body.relationshipType,
        isPrimary: true,
        isEmergencyContact: true,
      })

      if (body.enableStudentPortal) {
        const loginUsername = await allocatePortalLoginUsername(tx, school.id, school.schoolCode)
        const passwordHash = await hashInitialStudentPassword(studentFields.dateOfBirth)
        await tx.insert(studentAccounts).values({
          schoolId: school.id,
          studentId: student.id,
          loginUsername,
          passwordHash,
          mustChangePassword: true,
          status: "active",
        })
      }

      if (body.enableParentPortal) {
        const [existingParentAccount] = await tx
          .select({ id: parentAccounts.id })
          .from(parentAccounts)
          .where(
            and(
              eq(parentAccounts.schoolId, school.id),
              eq(parentAccounts.parentProfileId, body.parentProfileId),
            ),
          )
          .limit(1)
        if (!existingParentAccount) {
          const passwordHash = await hashInitialParentPasswordFromChildDob(studentFields.dateOfBirth)
          const loginUsername = await allocatePortalLoginUsername(tx, school.id, school.schoolCode)
          await tx.insert(parentAccounts).values({
            schoolId: school.id,
            parentProfileId: body.parentProfileId,
            loginUsername,
            passwordHash,
            mustChangePassword: true,
            status: "active",
          })
        }
      }

      const now = new Date()
      const [updatedApp] = await tx
        .update(admissionApplications)
        .set({
          status: "enrolled",
          enrolledStudentId: student.id,
          enrolledAt: now,
          updatedAt: now,
          statusVersion: current.statusVersion + 1,
        })
        .where(
          and(
            eq(admissionApplications.id, applicationId),
            eq(admissionApplications.schoolId, school.id),
            eq(admissionApplications.status, "accepted"),
          ),
        )
        .returning()
      if (!updatedApp) {
        throw new ApiError(409, "ENROLLMENT_CONFLICT", "Enrollment could not be completed. Refresh and try again.")
      }

      await insertApplicationEvent(tx, {
        applicationId,
        schoolId: school.id,
        kind: "enrollment_completed",
        summary: `Student enrolled in ${section.name} with roll ${body.rollNumber.trim()}.`,
        visibility: "parent_visible",
        actorKind: "school_admin",
        actorId: adminId,
        actorLabel: adminLabel,
        metadata: {
          studentId: student.id,
          studentNumber,
          rollNumber: body.rollNumber.trim(),
          sectionId: body.sectionId,
          parentProfileId: body.parentProfileId,
          enableStudentPortal: body.enableStudentPortal,
          enableParentPortal: body.enableParentPortal,
          capacityOverride: body.capacityOverride ?? false,
          clientSubmitKey: body.clientSubmitKey ?? null,
          studentCorrections: body.student ?? null,
        },
      })

      if (body.capacityOverride && placement.isFull) {
        await insertApplicationEvent(tx, {
          applicationId,
          schoolId: school.id,
          kind: "enrollment_capacity_override",
          summary: "Section capacity override was recorded for this enrollment.",
          visibility: "admin_only",
          actorKind: "school_admin",
          actorId: adminId,
          actorLabel: adminLabel,
          metadata: {
            sectionId: body.sectionId,
            capacity: placement.capacity,
            occupied: placement.occupied,
          },
        })
      }

      await insertSchoolAudit(tx, {
        schoolId: school.id,
        actorAdminId: adminId,
        action: "admission.application.enroll",
        entityType: "admission_application",
        entityId: applicationId,
        afterData: {
          studentId: student.id,
          studentNumber,
          rollNumber: body.rollNumber.trim(),
          parentProfileId: body.parentProfileId,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
      })

      return student.id
    })
    studentId = result
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code !== "ALREADY_ENROLLED" && error.code !== "STALE_STATE") {
        await recordEnrollmentFailure(school, adminId, applicationId, error.message, meta)
      }
      throw error
    }
    const mapped = mapKnownRequestError(error)
    await recordEnrollmentFailure(
      school,
      adminId,
      applicationId,
      mapped?.message ?? "Enrollment failed.",
      meta,
    )
    if (mapped) {
      throw mapped
    }
    throw error
  }

  const parentEmail = app.parentEmail?.trim() || parent.email?.trim()
  if (parentEmail) {
    try {
      await emailParentAboutApplication({
        school,
        to: parentEmail,
        subject: `${school.name}: Enrollment confirmed`,
        text: `Enrollment is complete for application ${app.applicationNumber}. Sign in to the parent portal for next steps.`,
        html: `<p>Enrollment is complete for application <strong>${app.applicationNumber}</strong>.</p>`,
        jobType: "admission.enrollment.confirmed",
        idempotencyKey: `admission-enrolled-email:${applicationId}:${body.expectedStatusVersion}`,
      })
    } catch {
      /* email failure must not roll back enrollment */
    }
  }

  const { afterStudentPlacementChange } = await import("../../realtime/chat/chat-hooks")
  afterStudentPlacementChange({ schoolId: school.id, tenantId: school.tenantId, studentId })

  return getEnrollmentResult(school, applicationId, studentId)
}

async function recordEnrollmentFailure(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  message: string,
  meta: Meta,
) {
  const db = getDb()
  const adminLabel = await adminDisplayName(db, adminId)
  const app = await loadApplicationForSchool(school, applicationId)
  try {
    await db.transaction(async (tx) => {
      await insertApplicationEvent(tx, {
        applicationId,
        schoolId: school.id,
        kind: "enrollment_failed",
        summary: message,
        visibility: "admin_only",
        actorKind: "school_admin",
        actorId: adminId,
        actorLabel: adminLabel,
      })
      await insertSchoolAudit(tx, {
        schoolId: school.id,
        actorAdminId: adminId,
        action: "admission.application.enroll_failed",
        entityType: "admission_application",
        entityId: applicationId,
        afterData: { message },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
      })
    })
    await notifyAdminsInApp({
      school,
      type: "ADMISSION_ENROLLMENT_ATTENTION",
      variables: { applicationNumber: app.applicationNumber, applicationId: app.id },
      applicationId: app.id,
      idempotencyKey: `admission-enrollment-failed:${applicationId}:${Date.now()}`,
    })
  } catch {
    /* best-effort failure recording */
  }
}

async function getEnrollmentResult(school: ResolvedSchool, applicationId: string, studentId: string) {
  const db = getDb()
  const [student] = await db
    .select({
      id: students.id,
      studentNumber: students.studentNumber,
      admissionNumber: students.admissionNumber,
      displayName: students.displayName,
    })
    .from(students)
    .where(and(eq(students.schoolId, school.id), eq(students.id, studentId)))
    .limit(1)
  if (!student) {
    throw new ApiError(500, "INTERNAL_ERROR", "Enrollment result could not be loaded.")
  }
  const [enrollment] = await db
    .select({
      rollNumber: studentEnrollments.rollNumber,
      sectionId: studentEnrollments.sectionId,
      academicYearId: studentEnrollments.academicYearId,
    })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.studentId, studentId),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .limit(1)

  return {
    applicationId,
    student: {
      id: student.id,
      studentNumber: student.studentNumber,
      admissionNumber: student.admissionNumber,
      displayName: student.displayName,
      rollNumber: enrollment?.rollNumber ?? null,
    },
  }
}

export async function listEnrolledApplications(school: ResolvedSchool, query: { page: number; pageSize: number; q?: string }) {
  const { listApplications } = await import("./admission-applications.service")
  const base = await listApplications(school, {
    page: query.page,
    pageSize: query.pageSize,
    q: query.q,
    status: ["enrolled"],
  })
  const db = getDb()
  const enriched = await Promise.all(
    base.items.map(async (item) => {
      const [appRow] = await db
        .select({ enrolledStudentId: admissionApplications.enrolledStudentId, enrolledAt: admissionApplications.enrolledAt })
        .from(admissionApplications)
        .where(eq(admissionApplications.id, item.id))
        .limit(1)
      const studentId = appRow?.enrolledStudentId
      if (!studentId) {
        return { ...item, enrollment: null }
      }
      const [detail] = await db
        .select({
          admissionNumber: students.admissionNumber,
          displayName: students.displayName,
          rollNumber: studentEnrollments.rollNumber,
          sectionName: sections.name,
          enrolledOn: studentEnrollments.enrolledOn,
        })
        .from(students)
        .innerJoin(
          studentEnrollments,
          and(
            eq(studentEnrollments.studentId, students.id),
            eq(studentEnrollments.status, "active"),
          ),
        )
        .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
        .where(and(eq(students.schoolId, school.id), eq(students.id, studentId)))
        .limit(1)

      const [studentPortal] = await db
        .select({ status: studentAccounts.status })
        .from(studentAccounts)
        .where(and(eq(studentAccounts.schoolId, school.id), eq(studentAccounts.studentId, studentId)))
        .limit(1)

      const [parentLink] = await db
        .select({ parentProfileId: guardianRelationships.parentProfileId, fullName: parentProfiles.fullName })
        .from(guardianRelationships)
        .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
        .where(
          and(
            eq(guardianRelationships.schoolId, school.id),
            eq(guardianRelationships.studentId, studentId),
            eq(guardianRelationships.isPrimary, true),
          ),
        )
        .limit(1)

      let parentPortalStatus: string | null = null
      if (parentLink) {
        const [parentPortal] = await db
          .select({ status: parentAccounts.status })
          .from(parentAccounts)
          .where(
            and(
              eq(parentAccounts.schoolId, school.id),
              eq(parentAccounts.parentProfileId, parentLink.parentProfileId),
            ),
          )
          .limit(1)
        parentPortalStatus = parentPortal?.status ?? "not_provisioned"
      }

      return {
        ...item,
        enrollment: {
          studentId,
          studentName: detail?.displayName ?? item.applicantFirstName,
          admissionNumber: detail?.admissionNumber ?? null,
          rollNumber: detail?.rollNumber ?? null,
          sectionName: detail?.sectionName ?? null,
          enrolledAt: appRow?.enrolledAt?.toISOString() ?? null,
          enrolledOn: detail?.enrolledOn ?? null,
          parentName: parentLink?.fullName ?? item.parentName,
          studentPortalStatus: studentPortal?.status ?? "not_provisioned",
          parentPortalStatus,
        },
      }
    }),
  )
  return { items: enriched, pagination: base.pagination }
}

export async function listEnrollmentActivity(
  school: ResolvedSchool,
  query: z.infer<typeof enrollmentActivityQuerySchema>,
) {
  const db = getDb()
  const offset = (query.page - 1) * query.pageSize
  const where = and(
    eq(admissionApplicationEvents.schoolId, school.id),
    inArray(admissionApplicationEvents.kind, [...ENROLLMENT_EVENT_KINDS, "enrollment_capacity_override"]),
  )
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(admissionApplicationEvents)
    .where(where)

  const events = await db
    .select({
      event: admissionApplicationEvents,
      applicationNumber: admissionApplications.applicationNumber,
      applicantFirstName: admissionApplications.applicantFirstName,
      applicantLastName: admissionApplications.applicantLastName,
    })
    .from(admissionApplicationEvents)
    .innerJoin(admissionApplications, eq(admissionApplications.id, admissionApplicationEvents.applicationId))
    .where(where)
    .orderBy(desc(admissionApplicationEvents.createdAt))
    .limit(query.pageSize)
    .offset(offset)

  const total = countRow?.count ?? 0
  return {
    items: events.map((row) => ({
      id: row.event.id,
      applicationId: row.event.applicationId,
      applicationNumber: row.applicationNumber,
      studentName: [row.applicantFirstName, row.applicantLastName].filter(Boolean).join(" "),
      kind: row.event.kind,
      summary: row.event.summary,
      actorLabel: row.event.actorLabel,
      createdAt: row.event.createdAt.toISOString(),
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  }
}