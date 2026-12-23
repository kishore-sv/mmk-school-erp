import { createHash } from "node:crypto"

import { and, desc, eq, inArray } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import {
  academicYears,
  examStructureEntries,
  examinationDocumentPdfSettings,
  examinationHallTicketBatches,
  examinationHallTickets,
  examinations,
  grades,
  schools,
  sections,
  studentEnrollments,
  students,
  subjects,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { createStorageProvider } from "../../../storage"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"

import type { ExaminationDocumentPdfSettingsUpdate, HallTicketGenerate } from "./examination.schemas"
import {
  buildHallTicketPdf,
  buildZipFromFiles,
  DEFAULT_HALL_TICKET_INSTRUCTIONS,
  downloadObjectBytes,
  type ExaminationPdfSettings,
  type HallTicketPdfStudent,
  type TimetablePdfRow,
} from "./examination-pdf.service"
import { getPublishedTimetableForScope } from "./timetable.service"
import { computeDurationLabel, type TimetableScheduleSnapshotRow } from "./timetable-validation"

function hashPdfSettings(settings: ExaminationPdfSettings): string {
  return createHash("sha256").update(JSON.stringify(settings)).digest("hex")
}

function rowToPdfSettings(row: typeof examinationDocumentPdfSettings.$inferSelect): ExaminationPdfSettings {
  return {
    showLogo: row.showLogo,
    showStudentPhoto: row.showStudentPhoto,
    showAddress: row.showAddress,
    showContactDetails: row.showContactDetails,
    showSignatureArea: row.showSignatureArea,
    showSealArea: row.showSealArea,
    showSubjectCode: row.showSubjectCode,
    showExaminationInstructions: row.showExaminationInstructions,
    hallTicketInstructions: row.hallTicketInstructions ?? null,
  }
}

export async function getOrCreatePdfSettings(schoolId: string): Promise<ExaminationPdfSettings> {
  const db = getDb()
  const [row] = await db
    .select()
    .from(examinationDocumentPdfSettings)
    .where(eq(examinationDocumentPdfSettings.schoolId, schoolId))
    .limit(1)
  if (!row) {
    await db.insert(examinationDocumentPdfSettings).values({ schoolId })
    return {
      showLogo: true,
      showStudentPhoto: true,
      showAddress: true,
      showContactDetails: true,
      showSignatureArea: false,
      showSealArea: false,
      showSubjectCode: false,
      showExaminationInstructions: true,
      hallTicketInstructions: null,
    }
  }
  return rowToPdfSettings(row)
}

export async function updatePdfSettings(
  school: ResolvedSchool,
  actorId: string,
  body: ExaminationDocumentPdfSettingsUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await getOrCreatePdfSettings(school.id)
  const db = getDb()
  const patch: Partial<typeof examinationDocumentPdfSettings.$inferInsert> = { updatedAt: new Date() }
  if (body.showLogo !== undefined) patch.showLogo = body.showLogo
  if (body.showStudentPhoto !== undefined) patch.showStudentPhoto = body.showStudentPhoto
  if (body.showAddress !== undefined) patch.showAddress = body.showAddress
  if (body.showContactDetails !== undefined) patch.showContactDetails = body.showContactDetails
  if (body.showSignatureArea !== undefined) patch.showSignatureArea = body.showSignatureArea
  if (body.showSealArea !== undefined) patch.showSealArea = body.showSealArea
  if (body.showSubjectCode !== undefined) patch.showSubjectCode = body.showSubjectCode
  if (body.showExaminationInstructions !== undefined) {
    patch.showExaminationInstructions = body.showExaminationInstructions
  }
  if (body.hallTicketInstructions !== undefined) {
    patch.hallTicketInstructions = body.hallTicketInstructions
  }
  const [row] = await db
    .update(examinationDocumentPdfSettings)
    .set(patch)
    .where(eq(examinationDocumentPdfSettings.schoolId, school.id))
    .returning()
  await markHallTicketsOutdatedForSchool(school.id)
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.hall_ticket_pdf_settings_updated",
    entityType: "school",
    entityId: school.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return rowToPdfSettings(row!)
}

async function loadExamination(schoolId: string, examinationId: string) {
  const [row] = await getDb()
    .select({
      examination: examinations,
      structureName: examStructureEntries.name,
      yearName: academicYears.name,
      gradeName: grades.name,
      sectionName: sections.name,
    })
    .from(examinations)
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .innerJoin(academicYears, eq(academicYears.id, examinations.academicYearId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .where(and(eq(examinations.schoolId, schoolId), eq(examinations.id, examinationId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  return row
}

async function eligibleEnrollments(schoolId: string, examinationId: string) {
  const exam = await loadExamination(schoolId, examinationId)
  return getDb()
    .select({
      enrollmentId: studentEnrollments.id,
      rollNumber: studentEnrollments.rollNumber,
      studentId: students.id,
      displayName: students.displayName,
      admissionNumber: students.admissionNumber,
      photoObjectKey: students.photoObjectKey,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.academicYearId, exam.examination.academicYearId),
        eq(studentEnrollments.gradeId, exam.examination.gradeId),
        eq(studentEnrollments.sectionId, exam.examination.sectionId),
        eq(studentEnrollments.status, "active"),
        eq(students.status, "active"),
      ),
    )
}

/** Most recent batch that still counts for admin actions (ignores superseded outdated rows). */
async function latestActiveBatch(schoolId: string, examinationId: string) {
  const [row] = await getDb()
    .select()
    .from(examinationHallTicketBatches)
    .where(
      and(
        eq(examinationHallTicketBatches.schoolId, schoolId),
        eq(examinationHallTicketBatches.examinationId, examinationId),
        inArray(examinationHallTicketBatches.status, ["pending", "generating", "ready", "published"]),
      ),
    )
    .orderBy(desc(examinationHallTicketBatches.createdAt))
    .limit(1)
  return row ?? null
}

const GENERATION_IN_PROGRESS_STALE_MS = 120_000

async function latestPublishedBatch(schoolId: string, examinationId: string) {
  const [row] = await getDb()
    .select()
    .from(examinationHallTicketBatches)
    .where(
      and(
        eq(examinationHallTicketBatches.schoolId, schoolId),
        eq(examinationHallTicketBatches.examinationId, examinationId),
        eq(examinationHallTicketBatches.status, "published"),
      ),
    )
    .orderBy(desc(examinationHallTicketBatches.publishedAt))
    .limit(1)
  return row ?? null
}

async function pdfRowsFromSnapshot(
  schoolId: string,
  rows: TimetableScheduleSnapshotRow[],
): Promise<TimetablePdfRow[]> {
  const scheduled = rows.filter((row) => row.examDate && row.examStartTime && row.examEndTime)
  const subjectIds = [...new Set(scheduled.map((row) => row.subjectId).filter(Boolean))]
  const subjectMeta = new Map<string, { code: string; classification: string }>()
  if (subjectIds.length > 0) {
    const subjectRows = await getDb()
      .select({
        id: subjects.id,
        code: subjects.code,
        classification: subjects.classification,
      })
      .from(subjects)
      .where(and(eq(subjects.schoolId, schoolId), inArray(subjects.id, subjectIds)))
    for (const subject of subjectRows) {
      subjectMeta.set(subject.id, { code: subject.code, classification: subject.classification })
    }
  }

  return scheduled.map((row) => {
    const meta = subjectMeta.get(row.subjectId)
    return {
      subjectName: row.subjectName,
      examDate: row.examDate!,
      examStartTime: row.examStartTime!,
      examEndTime: row.examEndTime!,
      durationLabel: computeDurationLabel(row.examStartTime, row.examEndTime),
      roomName: row.roomName,
      subjectCode: row.subjectCode || meta?.code || null,
      classification: meta?.classification ?? null,
    }
  })
}

async function schoolBranding(school: ResolvedSchool) {
  const [row] = await getDb().select().from(schools).where(eq(schools.id, school.id)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "School not found.")
  }
  return {
    name: row.name,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    phone: row.phone,
    email: row.email,
    logoBytes: await downloadObjectBytes(row.logoStorageKey),
    principalSignatureBytes: await downloadObjectBytes(row.principalSignatureStorageKey),
    schoolSealBytes: await downloadObjectBytes(row.schoolSealStorageKey),
  }
}

export async function getAdminHallTicketState(school: ResolvedSchool, examinationId: string) {
  const exam = await loadExamination(school.id, examinationId)
  const published = await getPublishedTimetableForScope(school.id, examinationId)
  const enrollments = await eligibleEnrollments(school.id, examinationId)
  const batch = await latestActiveBatch(school.id, examinationId)
  const settings = await getOrCreatePdfSettings(school.id)
  const eligibleStudents = enrollments
    .map((row) => ({
      enrollmentId: row.enrollmentId,
      rollNumber: row.rollNumber,
      displayName: row.displayName,
    }))
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true }))

  return {
    examination: {
      id: exam.examination.id,
      structureName: exam.structureName,
      academicYearName: exam.yearName,
      gradeName: exam.gradeName,
      sectionName: exam.sectionName,
    },
    timetablePublished: Boolean(published),
    timetableVersionNumber: published?.meta.versionNumber ?? null,
    eligibleStudentCount: enrollments.length,
    eligibleStudents,
    pdfSettings: settings,
    timetableGeneralInstructions: published?.meta.generalInstructions ?? null,
    systemDefaultHallTicketInstructions: [...DEFAULT_HALL_TICKET_INSTRUCTIONS],
    batch: batch
      ? {
          id: batch.id,
          status: batch.status,
          studentCount: batch.studentCount,
          generatedCount: batch.generatedCount,
          failedCount: batch.failedCount,
          timetablePublicationVersion: batch.timetablePublicationVersion,
          publishedAt: batch.publishedAt?.toISOString() ?? null,
        }
      : null,
  }
}

export async function markHallTicketsOutdatedForExamination(schoolId: string, examinationId: string) {
  const db = getDb()
  await db
    .update(examinationHallTicketBatches)
    .set({ status: "outdated", updatedAt: new Date() })
    .where(
      and(
        eq(examinationHallTicketBatches.schoolId, schoolId),
        eq(examinationHallTicketBatches.examinationId, examinationId),
        inArray(examinationHallTicketBatches.status, ["ready", "published", "generating", "pending"]),
      ),
    )
}

async function markHallTicketsOutdatedForSchool(schoolId: string) {
  const db = getDb()
  await db
    .update(examinationHallTicketBatches)
    .set({ status: "outdated", updatedAt: new Date() })
    .where(
      and(
        eq(examinationHallTicketBatches.schoolId, schoolId),
        inArray(examinationHallTicketBatches.status, ["ready", "published", "generating", "pending"]),
      ),
    )
}

type SchoolBranding = Awaited<ReturnType<typeof schoolBranding>>

async function renderStudentHallTicketPdf(
  school: ResolvedSchool,
  examinationId: string,
  enrollmentId: string,
  published: NonNullable<Awaited<ReturnType<typeof getPublishedTimetableForScope>>>,
  settings: ExaminationPdfSettings,
  branding?: SchoolBranding,
  examContext?: Awaited<ReturnType<typeof loadExamination>>,
): Promise<{ bytes: Uint8Array; contentHash: string }> {
  const exam = examContext ?? (await loadExamination(school.id, examinationId))
  const [studentRow] = await getDb()
    .select({
      displayName: students.displayName,
      admissionNumber: students.admissionNumber,
      rollNumber: studentEnrollments.rollNumber,
      photoObjectKey: students.photoObjectKey,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(eq(studentEnrollments.schoolId, school.id), eq(studentEnrollments.id, enrollmentId)),
    )
    .limit(1)
  if (!studentRow) {
    throw new ApiError(404, "NOT_FOUND", "Student enrollment was not found.")
  }
  const resolvedBranding = branding ?? (await schoolBranding(school))
  const photoBytes = await downloadObjectBytes(studentRow.photoObjectKey)
  const student: HallTicketPdfStudent = {
    displayName: studentRow.displayName,
    admissionNumber: studentRow.admissionNumber,
    rollNumber: studentRow.rollNumber,
    gradeName: exam.gradeName,
    sectionName: exam.sectionName,
    academicYearName: exam.yearName,
    photoBytes,
  }
  const rows = await pdfRowsFromSnapshot(school.id, published.rows)
  const contentHash = createHash("sha256")
    .update(
      JSON.stringify({
        examinationId,
        enrollmentId,
        timetableVersion: published.meta.versionNumber,
        settings,
        rows,
        student: {
          displayName: student.displayName,
          admissionNumber: student.admissionNumber,
          rollNumber: student.rollNumber,
        },
      }),
    )
    .digest("hex")
  const bytes = await buildHallTicketPdf({
    branding: resolvedBranding,
    settings,
    student,
    context: {
      examinationName: exam.structureName,
      generalInstructions: published.meta.generalInstructions,
      rows,
      generatedAt: new Date(),
    },
  })
  return { bytes, contentHash }
}

async function uploadHallTicketPdf(
  school: ResolvedSchool,
  examinationId: string,
  enrollmentId: string,
  bytes: Uint8Array,
): Promise<string> {
  const objectKey = `tenants/${school.tenantId}/schools/${school.id}/examinations/${examinationId}/hall-tickets/${enrollmentId}.pdf`
  const storage = createStorageProvider(env)
  await storage.uploadObject(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    bytes,
    { contentType: "application/pdf", contentLength: bytes.byteLength },
  )
  return objectKey
}

export async function generateHallTickets(
  school: ResolvedSchool,
  actorId: string,
  examinationId: string,
  body: HallTicketGenerate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const published = await getPublishedTimetableForScope(school.id, examinationId)
  if (!published) {
    throw new ApiError(400, "TIMETABLE_REQUIRED", "Publish the exam timetable before generating hall tickets.")
  }
  let enrollments = await eligibleEnrollments(school.id, examinationId)
  if (body.studentEnrollmentIds && body.studentEnrollmentIds.length > 0) {
    const allowed = new Set(body.studentEnrollmentIds)
    enrollments = enrollments.filter((row) => allowed.has(row.enrollmentId))
    if (enrollments.length === 0) {
      throw new ApiError(400, "VALIDATION_ERROR", "None of the selected students are eligible for hall tickets.")
    }
  }
  if (enrollments.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "No eligible students were found for hall tickets.")
  }
  const settings = await getOrCreatePdfSettings(school.id)
  const settingsHash = hashPdfSettings(settings)
  const db = getDb()

  const batch = await db.transaction(async (tx) => {
    const [examRow] = await tx
      .select({ id: examinations.id })
      .from(examinations)
      .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, examinationId)))
      .for("update")
      .limit(1)
    if (!examRow) {
      throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
    }

    const [inProgress] = await tx
      .select()
      .from(examinationHallTicketBatches)
      .where(
        and(
          eq(examinationHallTicketBatches.schoolId, school.id),
          eq(examinationHallTicketBatches.examinationId, examinationId),
          eq(examinationHallTicketBatches.status, "generating"),
        ),
      )
      .limit(1)

    if (inProgress) {
      const ageMs = Date.now() - inProgress.updatedAt.getTime()
      if (ageMs < GENERATION_IN_PROGRESS_STALE_MS) {
        throw new ApiError(
          409,
          "GENERATION_IN_PROGRESS",
          "Hall ticket generation is already in progress. Wait until it finishes, then refresh this page.",
        )
      }
      await tx
        .update(examinationHallTicketBatches)
        .set({ status: "outdated", updatedAt: new Date() })
        .where(eq(examinationHallTicketBatches.id, inProgress.id))
    }

    await tx
      .update(examinationHallTicketBatches)
      .set({ status: "outdated", updatedAt: new Date() })
      .where(
        and(
          eq(examinationHallTicketBatches.schoolId, school.id),
          eq(examinationHallTicketBatches.examinationId, examinationId),
          inArray(examinationHallTicketBatches.status, ["ready", "published", "pending"]),
        ),
      )

    const [created] = await tx
      .insert(examinationHallTicketBatches)
      .values({
        schoolId: school.id,
        examinationId,
        timetablePublicationVersion: published.meta.versionNumber,
        pdfSettingsHash: settingsHash,
        status: "generating",
        studentCount: enrollments.length,
      })
      .returning()
    return created!
  })

  const examContext = await loadExamination(school.id, examinationId)
  const branding = await schoolBranding(school)

  let generated = 0
  let failed = 0
  for (const enrollment of enrollments) {
    try {
      const { bytes, contentHash } = await renderStudentHallTicketPdf(
        school,
        examinationId,
        enrollment.enrollmentId,
        published,
        settings,
        branding,
        examContext,
      )
      const objectKey = await uploadHallTicketPdf(school, examinationId, enrollment.enrollmentId, bytes)
      await db.insert(examinationHallTickets).values({
        schoolId: school.id,
        batchId: batch!.id,
        examinationId,
        studentEnrollmentId: enrollment.enrollmentId,
        status: "generated",
        pdfObjectKey: objectKey,
        contentHash,
      })
      generated += 1
    } catch (error) {
      failed += 1
      await db.insert(examinationHallTickets).values({
        schoolId: school.id,
        batchId: batch!.id,
        examinationId,
        studentEnrollmentId: enrollment.enrollmentId,
        status: "failed",
        errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Generation failed",
      })
    }
  }

  await db
    .update(examinationHallTicketBatches)
    .set({
      status: failed > 0 && generated === 0 ? "pending" : "ready",
      generatedCount: generated,
      failedCount: failed,
      updatedAt: new Date(),
    })
    .where(eq(examinationHallTicketBatches.id, batch!.id))

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.hall_tickets_generated",
    entityType: "examination",
    entityId: examinationId,
    afterData: { batchId: batch!.id, generated, failed },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return getAdminHallTicketState(school, examinationId)
}

export async function publishHallTickets(
  school: ResolvedSchool,
  actorId: string,
  examinationId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const batch = await latestActiveBatch(school.id, examinationId)
  if (!batch) {
    throw new ApiError(400, "VALIDATION_ERROR", "Generate hall tickets before publishing.")
  }
  if (batch.status === "published") {
    return getAdminHallTicketState(school, examinationId)
  }
  if (batch.status !== "ready") {
    throw new ApiError(400, "VALIDATION_ERROR", "Generate hall tickets before publishing.")
  }
  const published = await getPublishedTimetableForScope(school.id, examinationId)
  if (!published || published.meta.versionNumber !== batch.timetablePublicationVersion) {
    throw new ApiError(400, "STALE_TIMETABLE", "The timetable changed. Regenerate hall tickets first.")
  }

  const db = getDb()
  const [updated] = await db
    .update(examinationHallTicketBatches)
    .set({
      status: "published",
      publishedByAdminId: actorId,
      publishedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(examinationHallTicketBatches.id, batch.id),
        eq(examinationHallTicketBatches.status, "ready"),
      ),
    )
    .returning()

  if (!updated) {
    return getAdminHallTicketState(school, examinationId)
  }

  void notifyHallTicketsPublished(school, examinationId, updated.id)

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.hall_tickets_published",
    entityType: "examination",
    entityId: examinationId,
    afterData: { batchId: updated.id },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return getAdminHallTicketState(school, examinationId)
}

async function getPublishedHallTicketForEnrollment(
  schoolId: string,
  examinationId: string,
  enrollmentId: string,
) {
  const batch = await latestPublishedBatch(schoolId, examinationId)
  if (!batch) {
    throw new ApiError(404, "NOT_PUBLISHED", "Hall tickets have not been published yet.")
  }
  const [ticket] = await getDb()
    .select()
    .from(examinationHallTickets)
    .where(
      and(
        eq(examinationHallTickets.schoolId, schoolId),
        eq(examinationHallTickets.batchId, batch.id),
        eq(examinationHallTickets.studentEnrollmentId, enrollmentId),
        eq(examinationHallTickets.status, "generated"),
      ),
    )
    .limit(1)
  if (!ticket?.pdfObjectKey) {
    throw new ApiError(404, "NOT_FOUND", "Hall ticket was not found for this student.")
  }
  return { batch, ticket }
}

export async function streamHallTicketPdf(
  school: ResolvedSchool,
  examinationId: string,
  enrollmentId: string,
): Promise<Uint8Array> {
  const { ticket } = await getPublishedHallTicketForEnrollment(school.id, examinationId, enrollmentId)
  const bytes = await downloadObjectBytes(ticket.pdfObjectKey)
  if (!bytes || bytes.byteLength < 128) {
    throw new ApiError(404, "NOT_FOUND", "Hall ticket file is missing or incomplete. Ask the school to regenerate hall tickets.")
  }
  const header = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!)
  if (header !== "%PDF") {
    throw new ApiError(404, "NOT_FOUND", "Hall ticket file is missing or incomplete. Ask the school to regenerate hall tickets.")
  }
  return bytes
}

export async function streamHallTicketZip(school: ResolvedSchool, examinationId: string): Promise<Uint8Array> {
  const batch = await latestActiveBatch(school.id, examinationId)
  if (!batch || (batch.status !== "ready" && batch.status !== "published")) {
    throw new ApiError(400, "VALIDATION_ERROR", "Generate hall tickets before downloading the ZIP.")
  }
  const tickets = await getDb()
    .select({
      enrollmentId: examinationHallTickets.studentEnrollmentId,
      objectKey: examinationHallTickets.pdfObjectKey,
      rollNumber: studentEnrollments.rollNumber,
      displayName: students.displayName,
    })
    .from(examinationHallTickets)
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, examinationHallTickets.studentEnrollmentId))
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(
        eq(examinationHallTickets.schoolId, school.id),
        eq(examinationHallTickets.batchId, batch.id),
        eq(examinationHallTickets.status, "generated"),
      ),
    )
  const files: Array<{ name: string; bytes: Uint8Array }> = []
  for (const ticket of tickets) {
    if (!ticket.objectKey) {
      continue
    }
    const bytes = await downloadObjectBytes(ticket.objectKey)
    if (!bytes) {
      continue
    }
    const safeName = `${ticket.rollNumber}-${ticket.displayName}`.replace(/[^a-zA-Z0-9-_]+/g, "_").slice(0, 80)
    files.push({ name: `${safeName}.pdf`, bytes })
  }
  if (files.length === 0) {
    throw new ApiError(404, "NOT_FOUND", "No hall ticket PDFs are available.")
  }
  return buildZipFromFiles(files)
}

export async function previewHallTicketPdf(
  school: ResolvedSchool,
  examinationId: string,
  enrollmentId: string,
): Promise<Uint8Array> {
  const published = await getPublishedTimetableForScope(school.id, examinationId)
  if (!published) {
    throw new ApiError(400, "TIMETABLE_REQUIRED", "Publish the exam timetable before previewing hall tickets.")
  }
  const settings = await getOrCreatePdfSettings(school.id)
  const { bytes } = await renderStudentHallTicketPdf(school, examinationId, enrollmentId, published, settings)
  return bytes
}

export async function listPortalHallTickets(
  school: ResolvedSchool,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
  enrollmentId: string,
) {
  const exams = await getDb()
    .select({ examinationId: examinations.id, examinationName: examStructureEntries.name })
    .from(examinations)
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .where(
      and(
        eq(examinations.schoolId, school.id),
        eq(examinations.academicYearId, academicYearId),
        eq(examinations.gradeId, gradeId),
        eq(examinations.sectionId, sectionId),
      ),
    )
  const items: Array<{ examinationId: string; examinationName: string; publishedAt: string }> = []
  for (const exam of exams) {
    try {
      const { batch } = await getPublishedHallTicketForEnrollment(school.id, exam.examinationId, enrollmentId)
      items.push({
        examinationId: exam.examinationId,
        examinationName: exam.examinationName,
        publishedAt: batch.publishedAt!.toISOString(),
      })
    } catch (error) {
      if (error instanceof ApiError && error.code === "NOT_PUBLISHED") {
        continue
      }
      throw error
    }
  }
  return { items }
}

export async function portalHallTicketPdf(
  school: ResolvedSchool,
  examinationId: string,
  enrollmentId: string,
): Promise<Uint8Array> {
  await getPublishedHallTicketForEnrollment(school.id, examinationId, enrollmentId)
  return streamHallTicketPdf(school, examinationId, enrollmentId)
}

export async function notifyTimetablePublished(
  school: ResolvedSchool,
  examinationId: string,
  versionNumber: number,
) {
  const { notifyExaminationTimetablePublished } = await import("../academic-notifications/examination-timetable-notifications.service")
  await notifyExaminationTimetablePublished(school, examinationId, versionNumber).catch(() => undefined)
}

export async function notifyHallTicketsPublished(
  school: ResolvedSchool,
  examinationId: string,
  batchId: string,
) {
  const { notifyExaminationHallTicketsPublished } = await import("../academic-notifications/examination-timetable-notifications.service")
  await notifyExaminationHallTicketsPublished(school, examinationId, batchId).catch(() => undefined)
}