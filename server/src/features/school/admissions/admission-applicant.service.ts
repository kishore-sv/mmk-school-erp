import { createHash, randomUUID } from "node:crypto"

import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  admissionApplicantAccounts,
  admissionApplicantSessions,
  admissionApplicationCorrectionRequests,
  admissionApplications,
  admissionCycles,
  admissionPortalSite,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assertPasswordPolicy, hashPassword, verifyPassword } from "../../platform/auth/password"
import { ApiError } from "../../platform/errors"
import { emailParentAboutApplication, notifyAdminsInApp } from "./admission-notifications.service"
import {
  assertNoDuplicateApplication,
  correctionOverdue,
  insertApplicationEvent,
  nextApplicationNumber,
} from "./admissions.shared"
import { consumeApplicantSignupOtp } from "./admission-applicant-otp"
import { resolveApplicationFeePaise } from "./admission-application-payment.service"
import { assertNewApplicationsAllowed } from "./admission-public.service"
import { defaultFormConfig } from "./admission-portal-defaults"
import type { applicantApplicationBodySchema, applicantCorrectionPatchSchema } from "./admissions.schemas"
import type { z } from "zod"

function sessionExpiry(): Date {
  return new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
}

export async function registerApplicant(
  school: ResolvedSchool,
  body: { email: string; password: string; otp: string },
) {
  await assertPasswordPolicy(body.password)
  const db = getDb()
  const email = body.email.trim().toLowerCase()
  await consumeApplicantSignupOtp(school, email, body.otp)
  const [existing] = await db
    .select({ id: admissionApplicantAccounts.id })
    .from(admissionApplicantAccounts)
    .where(and(eq(admissionApplicantAccounts.schoolId, school.id), eq(admissionApplicantAccounts.email, email)))
    .limit(1)
  if (existing) {
    throw new ApiError(409, "CONFLICT", "An account with this email already exists.")
  }
  const passwordHash = await hashPassword(body.password)
  const [account] = await db
    .insert(admissionApplicantAccounts)
    .values({
      schoolId: school.id,
      email,
      passwordHash,
      emailVerifiedAt: new Date(),
    })
    .returning()
  return { accountId: account!.id, email }
}

export async function loginApplicant(school: ResolvedSchool, body: { email: string; password: string }) {
  const db = getDb()
  const email = body.email.trim().toLowerCase()
  const [account] = await db
    .select()
    .from(admissionApplicantAccounts)
    .where(and(eq(admissionApplicantAccounts.schoolId, school.id), eq(admissionApplicantAccounts.email, email)))
    .limit(1)
  if (!account || !(await verifyPassword(body.password, account.passwordHash))) {
    throw new ApiError(401, "UNAUTHENTICATED", "Invalid email or password.")
  }
  const refreshToken = randomUUID()
  const refreshTokenHash = createHash("sha256").update(refreshToken).digest("hex")
  const [session] = await db
    .insert(admissionApplicantSessions)
    .values({
      schoolId: school.id,
      applicantAccountId: account.id,
      refreshTokenHash,
      expiresAt: sessionExpiry(),
    })
    .returning()
  return { sessionId: session!.id, applicantAccountId: account.id, refreshToken }
}

export async function resolveApplicantFromToken(schoolId: string, token: string) {
  const hash = createHash("sha256").update(token).digest("hex")
  const db = getDb()
  const [session] = await db
    .select()
    .from(admissionApplicantSessions)
    .where(eq(admissionApplicantSessions.refreshTokenHash, hash))
    .limit(1)
  if (!session || session.schoolId !== schoolId || session.revokedAt || session.expiresAt < new Date()) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return session.applicantAccountId
}

export async function createApplicantApplication(
  school: ResolvedSchool,
  applicantAccountId: string,
  body: z.infer<typeof applicantApplicationBodySchema>,
) {
  await assertNewApplicationsAllowed(school)
  const db = getDb()
  return db.transaction(async (tx) => {
    await assertNoDuplicateApplication(tx, school.id, {
      academicYearId: body.academicYearId,
      gradeId: body.gradeId,
      applicantFirstName: body.applicantFirstName,
      applicantLastName: body.applicantLastName,
      dateOfBirth: body.dateOfBirth,
    })

    const [portalSite] = await tx
      .select()
      .from(admissionPortalSite)
      .where(eq(admissionPortalSite.schoolId, school.id))
      .limit(1)
    const formVersion = portalSite?.publishedFormVersion ?? 1

    const [cycle] = await tx
      .select()
      .from(admissionCycles)
      .where(
        and(eq(admissionCycles.schoolId, school.id), eq(admissionCycles.academicYearId, body.academicYearId)),
      )
      .limit(1)
    const fee = resolveApplicationFeePaise(cycle ?? null, body.gradeId)

    const applicationNumber = await nextApplicationNumber(tx, school.id)
    const [app] = await tx
      .insert(admissionApplications)
      .values({
        schoolId: school.id,
        applicationNumber,
        status: "draft",
        academicYearId: body.academicYearId,
        gradeId: body.gradeId,
        applicantAccountId,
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
        formConfigVersion: formVersion || defaultFormConfig().version,
        applicationFeeAmountPaise: fee.amountPaise,
        paymentStatus: fee.amountPaise && fee.amountPaise > 0 ? "pending" : "not_required",
      })
      .returning()

    await insertApplicationEvent(tx, {
      applicationId: app!.id,
      schoolId: school.id,
      kind: "created",
      summary: "Application draft created.",
      visibility: "parent_visible",
      actorKind: "applicant",
      actorId: applicantAccountId,
    })

    return { id: app!.id, applicationNumber: app!.applicationNumber, status: app!.status }
  })
}

export async function submitApplicantApplication(
  school: ResolvedSchool,
  applicantAccountId: string,
  applicationId: string,
) {
  const db = getDb()
  const result = await db.transaction(async (tx) => {
    const [app] = await tx
      .select()
      .from(admissionApplications)
      .where(
        and(
          eq(admissionApplications.id, applicationId),
          eq(admissionApplications.schoolId, school.id),
          eq(admissionApplications.applicantAccountId, applicantAccountId),
        ),
      )
      .limit(1)
    if (!app) {
      throw new ApiError(404, "NOT_FOUND", "Application not found.")
    }
    if (app.status !== "draft") {
      throw new ApiError(409, "INVALID_STATE", "Only draft applications can be submitted.")
    }
    if (app.paymentStatus === "pending") {
      throw new ApiError(409, "PAYMENT_REQUIRED", "Complete the application fee payment before submitting.")
    }
    if (app.paymentStatus === "failed") {
      throw new ApiError(409, "PAYMENT_REQUIRED", "Application fee payment failed. Retry payment before submitting.")
    }

    await assertNoDuplicateApplication(tx, school.id, {
      academicYearId: app.academicYearId,
      gradeId: app.gradeId,
      applicantFirstName: app.applicantFirstName,
      applicantLastName: app.applicantLastName,
      dateOfBirth: app.dateOfBirth,
      excludeApplicationId: app.id,
    })

    const [updated] = await tx
      .update(admissionApplications)
      .set({
        status: "submitted",
        submittedAt: new Date(),
        statusVersion: app.statusVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(admissionApplications.id, applicationId))
      .returning()

    await insertApplicationEvent(tx, {
      applicationId,
      schoolId: school.id,
      kind: "submitted",
      summary: "Application submitted.",
      visibility: "parent_visible",
      actorKind: "applicant",
      actorId: applicantAccountId,
    })

    return updated!
  })

  await notifyAdminsInApp({
    school,
    type: "ADMISSION_APPLICATION_SUBMITTED",
    variables: { applicationNumber: result.applicationNumber, applicationId: result.id },
    applicationId: result.id,
    idempotencyKey: `admission-submitted:${result.id}`,
  })

  return { id: result.id, status: result.status, applicationNumber: result.applicationNumber }
}

export async function resubmitCorrections(
  school: ResolvedSchool,
  applicantAccountId: string,
  applicationId: string,
  patch: z.infer<typeof applicantCorrectionPatchSchema>,
) {
  const db = getDb()
  const result = await db.transaction(async (tx) => {
    const [app] = await tx
      .select()
      .from(admissionApplications)
      .where(
        and(
          eq(admissionApplications.id, applicationId),
          eq(admissionApplications.schoolId, school.id),
          eq(admissionApplications.applicantAccountId, applicantAccountId),
        ),
      )
      .limit(1)
    if (!app) {
      throw new ApiError(404, "NOT_FOUND", "Application not found.")
    }
    if (app.status !== "correction_required") {
      throw new ApiError(409, "INVALID_STATE", "This application is not awaiting corrections.")
    }
    if (correctionOverdue(app)) {
      throw new ApiError(
        409,
        "CORRECTION_DEADLINE_PASSED",
        "The correction deadline has passed. Contact the school to extend corrections.",
      )
    }

    const [correction] = app.activeCorrectionRequestId
      ? await tx
          .select()
          .from(admissionApplicationCorrectionRequests)
          .where(eq(admissionApplicationCorrectionRequests.id, app.activeCorrectionRequestId))
          .limit(1)
      : []

    const allowedFields = new Set((correction?.fieldKeys as string[]) ?? [])
    const updates: Partial<typeof admissionApplications.$inferInsert> = {
      status: "submitted",
      activeCorrectionRequestId: null,
      correctionDeadline: null,
      submittedAt: new Date(),
      statusVersion: app.statusVersion + 1,
      updatedAt: new Date(),
    }

    for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
      if (key === "formData") {
        if (allowedFields.has("formData") || allowedFields.size === 0) {
          updates.formData = { ...(app.formData as object), ...(patch.formData ?? {}) }
        }
        continue
      }
      if (!allowedFields.has(key)) {
        continue
      }
      const value = patch[key]
      if (value !== undefined) {
        ;(updates as Record<string, unknown>)[key] = value
      }
    }

    if (updates.applicantFirstName || updates.applicantLastName || updates.dateOfBirth) {
      await assertNoDuplicateApplication(tx, school.id, {
        academicYearId: app.academicYearId,
        gradeId: app.gradeId,
        applicantFirstName: (updates.applicantFirstName as string) ?? app.applicantFirstName,
        applicantLastName: (updates.applicantLastName as string) ?? app.applicantLastName,
        dateOfBirth: (updates.dateOfBirth as string) ?? app.dateOfBirth,
        excludeApplicationId: app.id,
      })
    }

    const [updated] = await tx
      .update(admissionApplications)
      .set(updates)
      .where(eq(admissionApplications.id, applicationId))
      .returning()

    if (correction) {
      await tx
        .update(admissionApplicationCorrectionRequests)
        .set({ fulfilledAt: new Date() })
        .where(eq(admissionApplicationCorrectionRequests.id, correction.id))
    }

    await insertApplicationEvent(tx, {
      applicationId,
      schoolId: school.id,
      kind: "correction_resubmitted",
      summary: "Parent resubmitted corrected application details.",
      visibility: "parent_visible",
      actorKind: "applicant",
      actorId: applicantAccountId,
    })

    return updated!
  })

  await notifyAdminsInApp({
    school,
    type: "ADMISSION_CORRECTION_SUBMITTED",
    variables: { applicationNumber: result.applicationNumber, applicationId: result.id },
    applicationId: result.id,
    idempotencyKey: `admission-correction-submitted:${result.id}:${result.statusVersion}`,
  })

  const parentEmail = result.parentEmail?.trim()
  if (parentEmail) {
    await emailParentAboutApplication({
      school,
      to: parentEmail,
      subject: `${school.name}: Correction received for ${result.applicationNumber}`,
      text: `We received your corrected application ${result.applicationNumber}.`,
      html: `<p>We received your corrected application <strong>${result.applicationNumber}</strong>.</p>`,
      jobType: "admission.application.correction_received",
      idempotencyKey: `admission-correction-ack:${result.id}:${result.statusVersion}`,
    })
  }

  return { id: result.id, status: result.status }
}