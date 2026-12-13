import { and, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  admissionApplicationAdminNotes,
  admissionApplicationCorrectionRequests,
  admissionApplicationDocuments,
  admissionApplicationEvents,
  admissionApplications,
  grades,
  parentProfiles,
  schoolAdminAccounts,
  storageUploads,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { insertSchoolAudit } from "../audit"
import { ApiError } from "../../platform/errors"
import { emailParentAboutApplication, notifyAdminsInApp } from "./admission-notifications.service"
import {
  adminDisplayName,
  assertExpectedStatusVersion,
  assertNoDuplicateApplication,
  correctionOverdue,
  DECISION_STATUSES,
  insertApplicationEvent,
  loadApplicationForSchool,
  type AdmissionApplicationStatus,
} from "./admissions.shared"
import type {
  acceptApplicationSchema,
  addAdminNoteSchema,
  applicationListQuerySchema,
  rejectApplicationSchema,
  reopenApplicationSchema,
  requestCorrectionsSchema,
  startReviewSchema,
} from "./admissions.schemas"
import type { z } from "zod"

type ListQuery = z.infer<typeof applicationListQuerySchema>

function listItemFromRow(row: {
  app: typeof admissionApplications.$inferSelect
  academicYearName: string | null
  gradeName: string | null
}) {
  return {
    id: row.app.id,
    applicationNumber: row.app.applicationNumber,
    status: row.app.status,
    academicYearId: row.app.academicYearId,
    academicYearName: row.academicYearName,
    gradeId: row.app.gradeId,
    gradeName: row.gradeName,
    applicantFirstName: row.app.applicantFirstName,
    applicantLastName: row.app.applicantLastName,
    dateOfBirth: row.app.dateOfBirth,
    parentName: [row.app.parentFirstName, row.app.parentLastName].filter(Boolean).join(" ") || null,
    parentPhone: row.app.parentPhone,
    parentEmail: row.app.parentEmail,
    submittedAt: row.app.submittedAt?.toISOString() ?? null,
    updatedAt: row.app.updatedAt.toISOString(),
    paymentStatus: row.app.paymentStatus,
    acceptedAt: row.app.acceptedAt?.toISOString() ?? null,
    correctionOverdue: correctionOverdue({
      status: row.app.status,
      correctionDeadline: row.app.correctionDeadline,
    }),
  }
}

export async function listApplications(school: ResolvedSchool, query: ListQuery) {
  const db = getDb()
  const page = query.page
  const pageSize = query.pageSize
  const offset = (page - 1) * pageSize

  const conditions = [eq(admissionApplications.schoolId, school.id)]

  if (query.history) {
    conditions.push(inArray(admissionApplications.status, ["enrolled", "withdrawn"]))
  } else if (query.status?.length) {
    conditions.push(inArray(admissionApplications.status, query.status as AdmissionApplicationStatus[]))
  }

  if (query.academicYearId) {
    conditions.push(eq(admissionApplications.academicYearId, query.academicYearId))
  }
  if (query.gradeId) {
    conditions.push(eq(admissionApplications.gradeId, query.gradeId))
  }
  if (query.submittedFrom) {
    conditions.push(gte(admissionApplications.submittedAt, new Date(`${query.submittedFrom}T00:00:00.000Z`)))
  }
  if (query.submittedTo) {
    conditions.push(lte(admissionApplications.submittedAt, new Date(`${query.submittedTo}T23:59:59.999Z`)))
  }
  if (query.q?.trim()) {
    const term = `%${query.q.trim()}%`
    conditions.push(
      or(
        ilike(admissionApplications.applicationNumber, term),
        ilike(admissionApplications.applicantFirstName, term),
        ilike(admissionApplications.applicantLastName, term),
        ilike(admissionApplications.parentEmail, term),
        ilike(admissionApplications.parentPhone, term),
        sql`concat(${admissionApplications.applicantFirstName}, ' ', ${admissionApplications.applicantLastName}) ILIKE ${term}`,
        sql`concat(${admissionApplications.parentFirstName}, ' ', ${admissionApplications.parentLastName}) ILIKE ${term}`,
      )!,
    )
  }

  const where = and(...conditions)

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(admissionApplications)
    .where(where)

  const rows = await db
    .select({
      app: admissionApplications,
      academicYearName: academicYears.name,
      gradeName: grades.name,
    })
    .from(admissionApplications)
    .leftJoin(academicYears, eq(academicYears.id, admissionApplications.academicYearId))
    .leftJoin(grades, eq(grades.id, admissionApplications.gradeId))
    .where(where)
    .orderBy(desc(admissionApplications.submittedAt), desc(admissionApplications.updatedAt))
    .limit(pageSize)
    .offset(offset)

  const total = countRow?.count ?? 0
  return {
    items: rows.map(listItemFromRow),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  }
}

export async function getApplicationDetail(school: ResolvedSchool, applicationId: string) {
  const db = getDb()
  const app = await loadApplicationForSchool(school, applicationId)

  const [yearName, gradeName, parentProfile] = await Promise.all([
    db.select({ name: academicYears.name }).from(academicYears).where(eq(academicYears.id, app.academicYearId)).then((r) => r[0]?.name ?? null),
    db.select({ name: grades.name }).from(grades).where(eq(grades.id, app.gradeId)).then((r) => r[0]?.name ?? null),
    app.linkedParentProfileId
      ? db
          .select()
          .from(parentProfiles)
          .where(eq(parentProfiles.id, app.linkedParentProfileId))
          .then((r) => r[0] ?? null)
      : Promise.resolve(null),
  ])

  const documents = await db
    .select({
      doc: admissionApplicationDocuments,
      upload: storageUploads,
    })
    .from(admissionApplicationDocuments)
    .innerJoin(storageUploads, eq(storageUploads.id, admissionApplicationDocuments.storageUploadId))
    .where(eq(admissionApplicationDocuments.applicationId, applicationId))

  const events = await db
    .select()
    .from(admissionApplicationEvents)
    .where(eq(admissionApplicationEvents.applicationId, applicationId))
    .orderBy(admissionApplicationEvents.createdAt)

  const notes = await db
    .select({
      note: admissionApplicationAdminNotes,
      authorFullName: schoolAdminAccounts.fullName,
    })
    .from(admissionApplicationAdminNotes)
    .innerJoin(schoolAdminAccounts, eq(schoolAdminAccounts.id, admissionApplicationAdminNotes.authorAdminId))
    .where(eq(admissionApplicationAdminNotes.applicationId, applicationId))
    .orderBy(admissionApplicationAdminNotes.createdAt)

  const activeCorrection = app.activeCorrectionRequestId
    ? await db
        .select()
        .from(admissionApplicationCorrectionRequests)
        .where(eq(admissionApplicationCorrectionRequests.id, app.activeCorrectionRequestId))
        .then((r) => r[0] ?? null)
    : null

  return {
    ...listItemFromRow({ app, academicYearName: yearName, gradeName }),
    gender: app.gender,
    address: [app.addressLine1, app.addressLine2, app.city, app.state, app.postalCode].filter(Boolean).join(", ") || null,
    addressLine1: app.addressLine1,
    addressLine2: app.addressLine2,
    city: app.city,
    state: app.state,
    postalCode: app.postalCode,
    parentFirstName: app.parentFirstName,
    parentLastName: app.parentLastName,
    enrolledAt: app.enrolledAt?.toISOString() ?? null,
    enrolledStudentId: app.enrolledStudentId,
    previousSchool: app.previousSchool,
    formData: app.formData,
    correctionDeadline: app.correctionDeadline,
    rejectionReason: app.rejectionReason,
    statusVersion: app.statusVersion,
    parentProfile: parentProfile ? { id: parentProfile.id, fullName: parentProfile.fullName } : null,
    payment: {
      status: app.paymentStatus,
      amountPaise: app.applicationFeeAmountPaise,
      transactionRef: app.paymentTransactionRef,
      paidAt: app.paidAt?.toISOString() ?? null,
    },
    activeCorrection: activeCorrection
      ? {
          id: activeCorrection.id,
          fieldKeys: activeCorrection.fieldKeys,
          documentKeys: activeCorrection.documentKeys,
          instructions: activeCorrection.instructions,
          deadline: activeCorrection.deadline,
          createdAt: activeCorrection.createdAt.toISOString(),
        }
      : null,
    documents: documents.map((row) => ({
      id: row.doc.id,
      documentKey: row.doc.documentKey,
      label: row.doc.label,
      fileName: row.upload.objectKey.split("/").pop() ?? row.doc.label,
      mimeType: row.upload.contentType,
      uploadedAt: row.doc.uploadedAt.toISOString(),
      reviewStatus: row.doc.verificationStatus,
    })),
    activity: events.map((e) => ({
      id: e.id,
      kind: e.kind,
      summary: e.summary,
      visibility: e.visibility,
      createdAt: e.createdAt.toISOString(),
      actorLabel: e.actorLabel,
    })),
    internalNotes: notes.map((row) => ({
      id: row.note.id,
      body: row.note.body,
      createdAt: row.note.createdAt.toISOString(),
      authorLabel: row.authorFullName,
    })),
  }
}

async function transitionApplication(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  input: {
    expectedStatusVersion?: number
    nextStatus: AdmissionApplicationStatus
    validate: (current: typeof admissionApplications.$inferSelect) => void
    event: { kind: string; summary: string; visibility: "parent_visible" | "admin_only" }
    patch: Partial<typeof admissionApplications.$inferInsert>
    auditAction: string
    afterCommit?: () => Promise<void>
  },
  meta: { ipAddress?: string | null; userAgent?: string | null; correlationId?: string | null },
) {
  const db = getDb()
  const adminLabel = await adminDisplayName(db, adminId)

  const result = await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(admissionApplications)
      .where(and(eq(admissionApplications.schoolId, school.id), eq(admissionApplications.id, applicationId)))
      .limit(1)
    if (!current) {
      throw new ApiError(404, "NOT_FOUND", "Application not found.")
    }
    assertExpectedStatusVersion(current, input.expectedStatusVersion)
    input.validate(current)

    const [updated] = await tx
      .update(admissionApplications)
      .set({
        ...input.patch,
        status: input.nextStatus,
        statusVersion: current.statusVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(admissionApplications.id, applicationId))
      .returning()
    if (!updated) {
      throw new ApiError(500, "INTERNAL_ERROR", "Application could not be updated.")
    }

    await insertApplicationEvent(tx, {
      applicationId,
      schoolId: school.id,
      kind: input.event.kind,
      summary: input.event.summary,
      visibility: input.event.visibility,
      actorKind: "school_admin",
      actorId: adminId,
      actorLabel: adminLabel,
    })

    await insertSchoolAudit(tx, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: input.auditAction,
      entityType: "admission_application",
      entityId: applicationId,
      beforeData: { status: current.status, statusVersion: current.statusVersion },
      afterData: { status: updated.status, statusVersion: updated.statusVersion },
      ...meta,
    })

    return updated
  })

  if (input.afterCommit) {
    await input.afterCommit().catch(() => undefined)
  }

  return getApplicationDetail(school, result.id)
}

export async function startReview(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  body: z.infer<typeof startReviewSchema>,
  meta: Parameters<typeof transitionApplication>[4],
) {
  return transitionApplication(
    school,
    adminId,
    applicationId,
    {
      expectedStatusVersion: body.expectedStatusVersion,
      nextStatus: "under_review",
      validate: (c) => {
        if (!["submitted", "under_review"].includes(c.status)) {
          throw new ApiError(409, "INVALID_STATE", "Only submitted applications can move to under review.")
        }
      },
      event: {
        kind: "review_started",
        summary: "Application is under review.",
        visibility: "parent_visible",
      },
      patch: {},
      auditAction: "admission.application.review_start",
    },
    meta,
  )
}

export async function acceptApplication(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  body: z.infer<typeof acceptApplicationSchema>,
  meta: Parameters<typeof transitionApplication>[4],
) {
  const app = await loadApplicationForSchool(school, applicationId)
  const parentEmail = app.parentEmail?.trim()
  return transitionApplication(
    school,
    adminId,
    applicationId,
    {
      expectedStatusVersion: body.expectedStatusVersion,
      nextStatus: "accepted",
      validate: (c) => {
        if (!DECISION_STATUSES.includes(c.status)) {
          throw new ApiError(409, "INVALID_STATE", "This application cannot be accepted in its current status.")
        }
      },
      event: {
        kind: "accepted",
        summary: "Application was accepted.",
        visibility: "parent_visible",
      },
      patch: { acceptedAt: new Date(), rejectedAt: null, rejectionReason: null },
      auditAction: "admission.application.accept",
      afterCommit: async () => {
        await notifyAdminsInApp({
          school,
          type: "ADMISSION_APPLICATION_ACCEPTED",
          variables: { applicationNumber: app.applicationNumber, applicationId: app.id },
          applicationId: app.id,
          idempotencyKey: `admission-accepted-admin:${app.id}:${app.statusVersion + 1}`,
        })
        if (parentEmail) {
          await emailParentAboutApplication({
            school,
            to: parentEmail,
            subject: `${school.name}: Admission application accepted`,
            text: `Your application ${app.applicationNumber} has been accepted. Sign in to the admissions portal for next steps.`,
            html: `<p>Your application <strong>${app.applicationNumber}</strong> has been accepted.</p>`,
            jobType: "admission.application.accepted",
            idempotencyKey: `admission-accepted-email:${app.id}:${app.statusVersion + 1}`,
          })
        }
      },
    },
    meta,
  )
}

export async function rejectApplication(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  body: z.infer<typeof rejectApplicationSchema>,
  meta: Parameters<typeof transitionApplication>[4],
) {
  const app = await loadApplicationForSchool(school, applicationId)
  const parentEmail = app.parentEmail?.trim()
  return transitionApplication(
    school,
    adminId,
    applicationId,
    {
      expectedStatusVersion: body.expectedStatusVersion,
      nextStatus: "rejected",
      validate: (c) => {
        if (!DECISION_STATUSES.includes(c.status)) {
          throw new ApiError(409, "INVALID_STATE", "This application cannot be rejected in its current status.")
        }
      },
      event: {
        kind: "rejected",
        summary: body.reason?.trim()
          ? `Application was rejected. Reason: ${body.reason.trim()}`
          : "Application was rejected.",
        visibility: "parent_visible",
      },
      patch: {
        rejectedAt: new Date(),
        rejectionReason: body.reason?.trim() || null,
        acceptedAt: null,
      },
      auditAction: "admission.application.reject",
      afterCommit: async () => {
        if (parentEmail) {
          await emailParentAboutApplication({
            school,
            to: parentEmail,
            subject: `${school.name}: Admission application update`,
            text: `Your application ${app.applicationNumber} was not accepted at this time.`,
            html: `<p>Your application <strong>${app.applicationNumber}</strong> was not accepted at this time.</p>`,
            jobType: "admission.application.rejected",
            idempotencyKey: `admission-rejected-email:${app.id}:${app.statusVersion + 1}`,
          })
        }
      },
    },
    meta,
  )
}

export async function reopenApplication(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  body: z.infer<typeof reopenApplicationSchema>,
  meta: Parameters<typeof transitionApplication>[4],
) {
  const app = await loadApplicationForSchool(school, applicationId)
  return transitionApplication(
    school,
    adminId,
    applicationId,
    {
      expectedStatusVersion: body.expectedStatusVersion,
      nextStatus: "under_review",
      validate: (c) => {
        if (c.status !== "rejected") {
          throw new ApiError(409, "INVALID_STATE", "Only rejected applications can be reopened.")
        }
      },
      event: {
        kind: "reopened",
        summary: "Rejected application was reopened for review.",
        visibility: "parent_visible",
      },
      patch: {
        rejectedAt: null,
        rejectionReason: null,
        activeCorrectionRequestId: null,
        correctionDeadline: null,
      },
      auditAction: "admission.application.reopen",
      afterCommit: async () => {
        await notifyAdminsInApp({
          school,
          type: "ADMISSION_APPLICATION_REOPENED",
          variables: { applicationNumber: app.applicationNumber, applicationId: app.id },
          applicationId: app.id,
          idempotencyKey: `admission-reopened:${app.id}:${app.statusVersion + 1}`,
        })
      },
    },
    meta,
  )
}

export async function requestCorrections(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  body: z.infer<typeof requestCorrectionsSchema>,
  meta: Parameters<typeof transitionApplication>[4],
) {
  const app = await loadApplicationForSchool(school, applicationId)
  const parentEmail = app.parentEmail?.trim()
  const db = getDb()

  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(admissionApplications)
      .where(and(eq(admissionApplications.schoolId, school.id), eq(admissionApplications.id, applicationId)))
      .limit(1)
    if (!current) {
      throw new ApiError(404, "NOT_FOUND", "Application not found.")
    }
    assertExpectedStatusVersion(current, body.expectedStatusVersion)
    if (!["submitted", "under_review", "correction_required"].includes(current.status)) {
      throw new ApiError(409, "INVALID_STATE", "Corrections cannot be requested for this application status.")
    }

    const adminLabel = await adminDisplayName(tx, adminId)
    const [correction] = await tx
      .insert(admissionApplicationCorrectionRequests)
      .values({
        applicationId,
        schoolId: school.id,
        requestedByAdminId: adminId,
        fieldKeys: body.fieldKeys,
        documentKeys: body.documentKeys,
        instructions: body.instructions.trim(),
        deadline: body.deadline ?? null,
      })
      .returning()

    const [updated] = await tx
      .update(admissionApplications)
      .set({
        status: "correction_required",
        statusVersion: current.statusVersion + 1,
        activeCorrectionRequestId: correction!.id,
        correctionDeadline: body.deadline ?? null,
        updatedAt: new Date(),
      })
      .where(eq(admissionApplications.id, applicationId))
      .returning()

    await insertApplicationEvent(tx, {
      applicationId,
      schoolId: school.id,
      kind: "correction_requested",
      summary: "Corrections were requested from the parent.",
      visibility: "parent_visible",
      actorKind: "school_admin",
      actorId: adminId,
      actorLabel: adminLabel,
    })

    await insertSchoolAudit(tx, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "admission.application.request_corrections",
      entityType: "admission_application",
      entityId: applicationId,
      afterData: { correctionRequestId: correction!.id },
      ...meta,
    })

    if (parentEmail) {
      await emailParentAboutApplication({
        school,
        to: parentEmail,
        subject: `${school.name}: Corrections required for ${app.applicationNumber}`,
        text: `Corrections are required for application ${app.applicationNumber}. ${body.instructions}`,
        html: `<p>Corrections are required for application <strong>${app.applicationNumber}</strong>.</p><p>${body.instructions}</p>`,
        jobType: "admission.application.correction_requested",
        idempotencyKey: `admission-correction-email:${app.id}:${updated!.statusVersion}`,
      })
    }

    return updated!
  }).then(() => getApplicationDetail(school, applicationId))
}

export async function addAdminNote(
  school: ResolvedSchool,
  adminId: string,
  applicationId: string,
  body: z.infer<typeof addAdminNoteSchema>,
) {
  await loadApplicationForSchool(school, applicationId)
  const db = getDb()
  const adminLabel = await adminDisplayName(db, adminId)
  const [note] = await db
    .insert(admissionApplicationAdminNotes)
    .values({
      applicationId,
      schoolId: school.id,
      body: body.body.trim(),
      authorAdminId: adminId,
    })
    .returning()

  await insertApplicationEvent(db, {
    applicationId,
    schoolId: school.id,
    kind: "admin_note",
    summary: "An internal note was added.",
    visibility: "admin_only",
    actorKind: "school_admin",
    actorId: adminId,
    actorLabel: adminLabel,
  })

  return { note: { id: note!.id, body: note!.body, createdAt: note!.createdAt.toISOString(), authorLabel: adminLabel } }
}