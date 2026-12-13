import { and, desc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  admissionApplicantAccounts,
  admissionApplicationCorrectionRequests,
  admissionApplicationDocuments,
  admissionApplicationEvents,
  admissionApplicationPayments,
  admissionApplications,
  grades,
  storageUploads,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { presignedApplicationDocumentDownload } from "./admission-documents.service"
import {
  applicantDisplayName,
  assertNoDuplicateApplication,
  correctionOverdue,
  insertApplicationEvent,
} from "./admissions.shared"
import type { applicantApplicationBodySchema, applicantCorrectionPatchSchema } from "./admissions.schemas"
import type { z } from "zod"

function assertOwned(app: { applicantAccountId: string | null }, applicantAccountId: string) {
  if (!app.applicantAccountId || app.applicantAccountId !== applicantAccountId) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.")
  }
}

function listItem(app: typeof admissionApplications.$inferSelect, yearName: string | null, gradeName: string | null) {
  return {
    id: app.id,
    applicationNumber: app.applicationNumber,
    status: app.status,
    academicYearId: app.academicYearId,
    academicYearName: yearName,
    gradeId: app.gradeId,
    gradeName: gradeName,
    studentName: applicantDisplayName(app.applicantFirstName, app.applicantLastName),
    applicantFirstName: app.applicantFirstName,
    applicantLastName: app.applicantLastName,
    dateOfBirth: app.dateOfBirth,
    submittedAt: app.submittedAt?.toISOString() ?? null,
    updatedAt: app.updatedAt.toISOString(),
    paymentStatus: app.paymentStatus,
    correctionOverdue: correctionOverdue({
      status: app.status,
      correctionDeadline: app.correctionDeadline,
    }),
  }
}

export async function listApplicantApplications(school: ResolvedSchool, applicantAccountId: string) {
  const db = getDb()
  const rows = await db
    .select({
      app: admissionApplications,
      academicYearName: academicYears.name,
      gradeName: grades.name,
    })
    .from(admissionApplications)
    .leftJoin(academicYears, eq(academicYears.id, admissionApplications.academicYearId))
    .leftJoin(grades, eq(grades.id, admissionApplications.gradeId))
    .where(
      and(
        eq(admissionApplications.schoolId, school.id),
        eq(admissionApplications.applicantAccountId, applicantAccountId),
      ),
    )
    .orderBy(desc(admissionApplications.updatedAt))

  return { items: rows.map((row) => listItem(row.app, row.academicYearName, row.gradeName)) }
}

export async function getApplicantApplication(
  school: ResolvedSchool,
  applicantAccountId: string,
  applicationId: string,
) {
  const db = getDb()
  const [row] = await db
    .select({
      app: admissionApplications,
      academicYearName: academicYears.name,
      gradeName: grades.name,
    })
    .from(admissionApplications)
    .leftJoin(academicYears, eq(academicYears.id, admissionApplications.academicYearId))
    .leftJoin(grades, eq(grades.id, admissionApplications.gradeId))
    .where(and(eq(admissionApplications.schoolId, school.id), eq(admissionApplications.id, applicationId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.")
  }
  assertOwned(row.app, applicantAccountId)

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
    .where(
      and(
        eq(admissionApplicationEvents.applicationId, applicationId),
        eq(admissionApplicationEvents.visibility, "parent_visible"),
      ),
    )
    .orderBy(admissionApplicationEvents.createdAt)

  const activeCorrection = row.app.activeCorrectionRequestId
    ? await db
        .select()
        .from(admissionApplicationCorrectionRequests)
        .where(eq(admissionApplicationCorrectionRequests.id, row.app.activeCorrectionRequestId))
        .then((r) => r[0] ?? null)
    : null

  const editable =
    row.app.status === "draft" ||
    (row.app.status === "correction_required" && !correctionOverdue(row.app))

  return {
    ...listItem(row.app, row.academicYearName, row.gradeName),
    gender: row.app.gender,
    addressLine1: row.app.addressLine1,
    addressLine2: row.app.addressLine2,
    city: row.app.city,
    state: row.app.state,
    postalCode: row.app.postalCode,
    parentFirstName: row.app.parentFirstName,
    parentLastName: row.app.parentLastName,
    parentEmail: row.app.parentEmail,
    parentPhone: row.app.parentPhone,
    previousSchool: row.app.previousSchool,
    formData: row.app.formData,
    formConfigVersion: row.app.formConfigVersion,
    correctionDeadline: row.app.correctionDeadline,
    rejectionReason: row.app.status === "rejected" ? row.app.rejectionReason : null,
    applicationFeeAmountPaise: row.app.applicationFeeAmountPaise,
    paidAt: row.app.paidAt?.toISOString() ?? null,
    editable,
    payment: {
      status: row.app.paymentStatus,
      amountPaise: row.app.applicationFeeAmountPaise,
      transactionRef: row.app.paymentTransactionRef,
      paidAt: row.app.paidAt?.toISOString() ?? null,
    },
    activeCorrection: activeCorrection
      ? {
          id: activeCorrection.id,
          fieldKeys: activeCorrection.fieldKeys as string[],
          documentKeys: activeCorrection.documentKeys as string[],
          instructions: activeCorrection.instructions,
          deadline: activeCorrection.deadline,
          createdAt: activeCorrection.createdAt.toISOString(),
        }
      : null,
    documents: documents.map(({ doc, upload }) => ({
      id: doc.id,
      documentKey: doc.documentKey,
      label: doc.label,
      fileName: doc.label,
      contentType: upload.contentType,
      uploadedAt: doc.uploadedAt.toISOString(),
      verificationStatus: doc.verificationStatus,
    })),
    timeline: events.map((event) => ({
      id: event.id,
      kind: event.kind,
      summary: event.summary,
      createdAt: event.createdAt.toISOString(),
    })),
  }
}

export async function updateApplicantApplication(
  school: ResolvedSchool,
  applicantAccountId: string,
  applicationId: string,
  body: z.infer<typeof applicantApplicationBodySchema>,
) {
  const db = getDb()
  return db.transaction(async (tx) => {
    const [app] = await tx
      .select()
      .from(admissionApplications)
      .where(and(eq(admissionApplications.id, applicationId), eq(admissionApplications.schoolId, school.id)))
      .limit(1)
    if (!app) {
      throw new ApiError(404, "NOT_FOUND", "Application not found.")
    }
    assertOwned(app, applicantAccountId)
    if (app.status !== "draft") {
      throw new ApiError(409, "INVALID_STATE", "Only draft applications can be updated.")
    }

    await assertNoDuplicateApplication(tx, school.id, {
      academicYearId: body.academicYearId,
      gradeId: body.gradeId,
      applicantFirstName: body.applicantFirstName,
      applicantLastName: body.applicantLastName,
      dateOfBirth: body.dateOfBirth,
      excludeApplicationId: app.id,
    })

    const [updated] = await tx
      .update(admissionApplications)
      .set({
        academicYearId: body.academicYearId,
        gradeId: body.gradeId,
        applicantFirstName: body.applicantFirstName.trim(),
        applicantLastName: body.applicantLastName.trim(),
        dateOfBirth: body.dateOfBirth,
        gender: body.gender ?? null,
        addressLine1: body.addressLine1 ?? null,
        parentFirstName: body.parentFirstName ?? null,
        parentLastName: body.parentLastName ?? null,
        parentEmail: body.parentEmail ?? null,
        parentPhone: body.parentPhone ?? null,
        previousSchool: body.previousSchool ?? null,
        formData: body.formData ?? {},
        updatedAt: new Date(),
      })
      .where(eq(admissionApplications.id, applicationId))
      .returning()

    await insertApplicationEvent(tx, {
      applicationId,
      schoolId: school.id,
      kind: "draft_saved",
      summary: "Application draft saved.",
      visibility: "parent_visible",
      actorKind: "applicant",
      actorId: applicantAccountId,
    })

    return { id: updated!.id, status: updated!.status }
  })
}

export async function downloadApplicantDocument(
  school: ResolvedSchool,
  applicantAccountId: string,
  applicationId: string,
  documentId: string,
) {
  const [app] = await getDb()
    .select({ applicantAccountId: admissionApplications.applicantAccountId })
    .from(admissionApplications)
    .where(and(eq(admissionApplications.id, applicationId), eq(admissionApplications.schoolId, school.id)))
    .limit(1)
  if (!app) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.")
  }
  assertOwned(app, applicantAccountId)
  return presignedApplicationDocumentDownload(school, applicationId, documentId)
}

export async function listApplicantPayments(school: ResolvedSchool, applicantAccountId: string) {
  const db = getDb()
  const rows = await db
    .select({
      payment: admissionApplicationPayments,
      app: admissionApplications,
    })
    .from(admissionApplicationPayments)
    .innerJoin(admissionApplications, eq(admissionApplications.id, admissionApplicationPayments.applicationId))
    .where(
      and(
        eq(admissionApplicationPayments.schoolId, school.id),
        eq(admissionApplicationPayments.applicantAccountId, applicantAccountId),
      ),
    )
    .orderBy(desc(admissionApplicationPayments.createdAt))

  return {
    items: rows.map(({ payment, app }) => ({
      id: payment.id,
      applicationId: payment.applicationId,
      applicationNumber: app.applicationNumber,
      studentName: applicantDisplayName(app.applicantFirstName, app.applicantLastName),
      amountPaise: payment.amountPaise,
      status: payment.status,
      transactionRef: payment.internalOrderId,
      paymentDate: payment.paidAt?.toISOString() ?? payment.createdAt.toISOString(),
      provider: payment.provider,
    })),
  }
}

export async function getApplicantSessionProfile(school: ResolvedSchool, applicantAccountId: string) {
  const [acc] = await getDb()
    .select()
    .from(admissionApplicantAccounts)
    .where(
      and(
        eq(admissionApplicantAccounts.schoolId, school.id),
        eq(admissionApplicantAccounts.id, applicantAccountId),
      ),
    )
    .limit(1)
  if (!acc) {
    throw new ApiError(404, "NOT_FOUND", "Account not found.")
  }
  return { applicantAccountId: acc.id, email: acc.email }
}