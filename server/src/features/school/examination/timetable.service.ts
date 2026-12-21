import { createHash } from "node:crypto"

import { and, desc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  examStructureEntries,
  examinationSubjectConfigs,
  examinationTimetableMeta,
  examinationTimetablePublications,
  examinations,
  grades,
  schools,
  sections,
  subjects,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"

import {
  buildTimetablePdf,
  downloadObjectBytes,
  type ExaminationPdfSettings,
  type SchoolPdfBranding,
  type TimetablePdfRow,
} from "./examination-pdf.service"
import type { TimetableDraftSave } from "./examination.schemas"
import {
  computeDurationLabel,
  durationMinutes,
  sortTimetableScheduleRows,
  validateTimetableSchedule,
  type TimetableScheduleRow,
  type TimetableScheduleSnapshotRow,
} from "./timetable-validation"

async function loadExamination(schoolId: string, examinationId: string) {
  const [row] = await getDb()
    .select({
      examination: examinations,
      structureName: examStructureEntries.name,
      yearName: academicYears.name,
      yearStart: academicYears.startDate,
      yearEnd: academicYears.endDate,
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

async function ensureTimetableMeta(schoolId: string, examinationId: string) {
  const db = getDb()
  const [existing] = await db
    .select()
    .from(examinationTimetableMeta)
    .where(and(eq(examinationTimetableMeta.schoolId, schoolId), eq(examinationTimetableMeta.examinationId, examinationId)))
    .limit(1)
  if (existing) {
    return existing
  }
  const [created] = await db
    .insert(examinationTimetableMeta)
    .values({ schoolId, examinationId, status: "draft" })
    .returning()
  return created!
}

async function loadDraftRows(schoolId: string, examinationId: string): Promise<TimetableScheduleRow[]> {
  const rows = await getDb()
    .select({
      subjectId: examinationSubjectConfigs.subjectId,
      subjectName: subjects.name,
      examDate: examinationSubjectConfigs.examDate,
      examStartTime: examinationSubjectConfigs.examStartTime,
      examEndTime: examinationSubjectConfigs.examEndTime,
      roomName: examinationSubjectConfigs.roomName,
      scheduleInstructions: examinationSubjectConfigs.scheduleInstructions,
    })
    .from(examinationSubjectConfigs)
    .innerJoin(subjects, eq(subjects.id, examinationSubjectConfigs.subjectId))
    .where(
      and(
        eq(examinationSubjectConfigs.schoolId, schoolId),
        eq(examinationSubjectConfigs.examinationId, examinationId),
      ),
    )
  return rows.map((row) => ({
    subjectId: row.subjectId,
    subjectName: row.subjectName,
    examDate: row.examDate,
    examStartTime: row.examStartTime,
    examEndTime: row.examEndTime,
    roomName: row.roomName,
    scheduleInstructions: row.scheduleInstructions,
  }))
}

function snapshotFromRows(rows: TimetableScheduleRow[]): TimetableScheduleSnapshotRow[] {
  return rows.map((row) => ({
    subjectId: row.subjectId,
    subjectName: row.subjectName,
    subjectCode: null,
    examDate: row.examDate,
    examStartTime: row.examStartTime,
    examEndTime: row.examEndTime,
    durationMinutes:
      row.examStartTime && row.examEndTime
        ? (() => {
            try {
              return durationMinutes(row.examStartTime, row.examEndTime)
            } catch {
              return null
            }
          })()
        : null,
    roomName: row.roomName,
    scheduleInstructions: row.scheduleInstructions,
  }))
}

async function latestPublishedPublication(schoolId: string, examinationId: string) {
  const [row] = await getDb()
    .select()
    .from(examinationTimetablePublications)
    .where(
      and(
        eq(examinationTimetablePublications.schoolId, schoolId),
        eq(examinationTimetablePublications.examinationId, examinationId),
      ),
    )
    .orderBy(desc(examinationTimetablePublications.versionNumber))
    .limit(1)
  return row ?? null
}

export async function getAdminTimetable(school: ResolvedSchool, examinationId: string) {
  const exam = await loadExamination(school.id, examinationId)
  const meta = await ensureTimetableMeta(school.id, examinationId)
  const draftRows = await loadDraftRows(school.id, examinationId)
  const validation = validateTimetableSchedule(draftRows, {
    academicYearStart: exam.yearStart,
    academicYearEnd: exam.yearEnd,
    requireCompleteForPublish: false,
  })
  const publication = await latestPublishedPublication(school.id, examinationId)
  return {
    examination: {
      id: exam.examination.id,
      structureName: exam.structureName,
      academicYearName: exam.yearName,
      gradeName: exam.gradeName,
      sectionName: exam.sectionName,
    },
    meta: {
      status: meta.status,
      generalInstructions: meta.generalInstructions,
      publishedVersionNumber: meta.publishedVersionNumber,
      lastPublishedAt: meta.lastPublishedAt?.toISOString() ?? null,
    },
    rows: sortTimetableScheduleRows(
      draftRows.map((row) => ({
        ...row,
        durationLabel: computeDurationLabel(row.examStartTime, row.examEndTime),
      })),
    ),
    publishedSnapshot: publication?.scheduleSnapshot ?? null,
    publishedVersionNumber: publication?.versionNumber ?? null,
    validation,
  }
}

export async function saveTimetableDraft(
  school: ResolvedSchool,
  actorId: string,
  examinationId: string,
  body: TimetableDraftSave,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const exam = await loadExamination(school.id, examinationId)
  const timetableMeta = await ensureTimetableMeta(school.id, examinationId)
  const allowedSubjectIds = new Set((await loadDraftRows(school.id, examinationId)).map((row) => row.subjectId))
  for (const item of body.subjects) {
    if (!allowedSubjectIds.has(item.subjectId)) {
      throw new ApiError(400, "VALIDATION_ERROR", "One or more subjects are not part of this examination.")
    }
  }

  const merged = new Map<string, TimetableScheduleRow>()
  for (const row of await loadDraftRows(school.id, examinationId)) {
    merged.set(row.subjectId, { ...row })
  }
  for (const item of body.subjects) {
    const current = merged.get(item.subjectId)
    if (!current) {
      continue
    }
    merged.set(item.subjectId, {
      ...current,
      examDate: item.examDate ?? current.examDate,
      examStartTime: item.examStartTime ?? current.examStartTime,
      examEndTime: item.examEndTime ?? current.examEndTime,
      roomName: item.roomName ?? current.roomName,
      scheduleInstructions: item.scheduleInstructions ?? current.scheduleInstructions,
    })
  }
  const draftRows = [...merged.values()]
  const validation = validateTimetableSchedule(draftRows, {
    academicYearStart: exam.yearStart,
    academicYearEnd: exam.yearEnd,
    requireCompleteForPublish: false,
  })
  if (validation.errors.length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", validation.errors[0]!.message, { issues: validation })
  }

  const db = getDb()
  for (const item of body.subjects) {
    await db
      .update(examinationSubjectConfigs)
      .set({
        examDate: item.examDate ?? null,
        examStartTime: item.examStartTime?.trim() || null,
        examEndTime: item.examEndTime?.trim() || null,
        roomName: item.roomName?.trim() || null,
        scheduleInstructions: item.scheduleInstructions?.trim() || null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(examinationSubjectConfigs.schoolId, school.id),
          eq(examinationSubjectConfigs.examinationId, examinationId),
          eq(examinationSubjectConfigs.subjectId, item.subjectId),
        ),
      )
  }

  const nextStatus =
    timetableMeta.status === "published" || timetableMeta.status === "revised" ? "revised" : timetableMeta.status

  await db
    .update(examinationTimetableMeta)
    .set({
      generalInstructions: body.generalInstructions?.trim() || null,
      status: nextStatus,
      updatedAt: new Date(),
    })
    .where(eq(examinationTimetableMeta.examinationId, examinationId))

  const { markHallTicketsOutdatedForExamination } = await import("./hall-tickets.service")
  if (nextStatus === "revised") {
    await markHallTicketsOutdatedForExamination(school.id, examinationId)
  }

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.timetable_draft_saved",
    entityType: "examination",
    entityId: examinationId,
    afterData: { subjectCount: body.subjects.length, status: nextStatus },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return getAdminTimetable(school, examinationId)
}

export async function publishTimetable(
  school: ResolvedSchool,
  actorId: string,
  examinationId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const exam = await loadExamination(school.id, examinationId)
  await ensureTimetableMeta(school.id, examinationId)
  const draftRows = await loadDraftRows(school.id, examinationId)
  const validation = validateTimetableSchedule(draftRows, {
    academicYearStart: exam.yearStart,
    academicYearEnd: exam.yearEnd,
    requireCompleteForPublish: true,
  })
  if (validation.errors.length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", validation.errors[0]!.message, { issues: validation })
  }

  const db = getDb()
  const timetableMeta = await ensureTimetableMeta(school.id, examinationId)
  const nextVersion = (timetableMeta.publishedVersionNumber ?? 0) + 1
  const snapshot = snapshotFromRows(draftRows)

  const [publication] = await db
    .insert(examinationTimetablePublications)
    .values({
      schoolId: school.id,
      examinationId,
      versionNumber: nextVersion,
      scheduleSnapshot: snapshot,
      generalInstructions: timetableMeta.generalInstructions,
      publishedByAdminId: actorId,
    })
    .returning()

  await db
    .update(examinationTimetableMeta)
    .set({
      status: "published",
      publishedVersionNumber: nextVersion,
      lastPublishedAt: publication!.publishedAt,
      lastPublishedByAdminId: actorId,
      updatedAt: new Date(),
    })
    .where(eq(examinationTimetableMeta.examinationId, examinationId))

  const { markHallTicketsOutdatedForExamination, notifyTimetablePublished } = await import("./hall-tickets.service")
  await markHallTicketsOutdatedForExamination(school.id, examinationId)
  void notifyTimetablePublished(school, examinationId, nextVersion)

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.timetable_published",
    entityType: "examination",
    entityId: examinationId,
    afterData: { versionNumber: nextVersion },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return getAdminTimetable(school, examinationId)
}

export async function getPublishedTimetableForScope(
  schoolId: string,
  examinationId: string,
): Promise<{
  meta: { versionNumber: number; publishedAt: string; generalInstructions: string | null }
  rows: TimetableScheduleSnapshotRow[]
} | null> {
  const [meta] = await getDb()
    .select()
    .from(examinationTimetableMeta)
    .where(and(eq(examinationTimetableMeta.schoolId, schoolId), eq(examinationTimetableMeta.examinationId, examinationId)))
    .limit(1)
  if (!meta || meta.status !== "published" || !meta.publishedVersionNumber) {
    return null
  }
  const [publication] = await getDb()
    .select()
    .from(examinationTimetablePublications)
    .where(
      and(
        eq(examinationTimetablePublications.schoolId, schoolId),
        eq(examinationTimetablePublications.examinationId, examinationId),
        eq(examinationTimetablePublications.versionNumber, meta.publishedVersionNumber),
      ),
    )
    .limit(1)
  if (!publication) {
    return null
  }
  return {
    meta: {
      versionNumber: publication.versionNumber,
      publishedAt: publication.publishedAt.toISOString(),
      generalInstructions: publication.generalInstructions,
    },
    rows: sortTimetableScheduleRows(publication.scheduleSnapshot as TimetableScheduleSnapshotRow[]),
  }
}

export async function listPortalTimetables(
  school: ResolvedSchool,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  const exams = await getDb()
    .select({
      examinationId: examinations.id,
      examinationName: examStructureEntries.name,
    })
    .from(examinations)
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .innerJoin(examinationTimetableMeta, eq(examinationTimetableMeta.examinationId, examinations.id))
    .where(
      and(
        eq(examinations.schoolId, school.id),
        eq(examinations.academicYearId, academicYearId),
        eq(examinations.gradeId, gradeId),
        eq(examinations.sectionId, sectionId),
        eq(examinationTimetableMeta.status, "published"),
      ),
    )
  const items: Array<{
    examinationId: string
    examinationName: string
    publishedAt: string
    versionNumber: number
  }> = []
  for (const exam of exams) {
    const published = await getPublishedTimetableForScope(school.id, exam.examinationId)
    if (!published) {
      continue
    }
    items.push({
      examinationId: exam.examinationId,
      examinationName: exam.examinationName,
      publishedAt: published.meta.publishedAt,
      versionNumber: published.meta.versionNumber,
    })
  }
  return { items }
}

async function schoolBranding(school: ResolvedSchool): Promise<SchoolPdfBranding> {
  const [row] = await getDb().select().from(schools).where(eq(schools.id, school.id)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "School not found.")
  }
  const logoBytes = await downloadObjectBytes(row.logoStorageKey)
  return {
    name: row.name,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    phone: row.phone,
    email: row.email,
    logoBytes,
    principalSignatureBytes: await downloadObjectBytes(row.principalSignatureStorageKey),
    schoolSealBytes: await downloadObjectBytes(row.schoolSealStorageKey),
  }
}

function pdfRowsFromSnapshot(rows: TimetableScheduleSnapshotRow[]): TimetablePdfRow[] {
  return sortTimetableScheduleRows(rows)
    .filter((row) => row.examDate && row.examStartTime && row.examEndTime)
    .map((row) => ({
      subjectName: row.subjectName,
      examDate: row.examDate!,
      examStartTime: row.examStartTime!,
      examEndTime: row.examEndTime!,
      durationLabel: computeDurationLabel(row.examStartTime, row.examEndTime),
      roomName: row.roomName,
    }))
}

export async function renderTimetablePdf(school: ResolvedSchool, examinationId: string): Promise<Uint8Array> {
  const exam = await loadExamination(school.id, examinationId)
  const published = await getPublishedTimetableForScope(school.id, examinationId)
  if (!published) {
    throw new ApiError(404, "NOT_PUBLISHED", "This timetable has not been published yet.")
  }
  const { getOrCreatePdfSettings } = await import("./hall-tickets.service")
  const settings: ExaminationPdfSettings = await getOrCreatePdfSettings(school.id)
  const branding = await schoolBranding(school)
  return buildTimetablePdf({
    branding,
    settings,
    examinationName: exam.structureName,
    academicYearName: exam.yearName,
    gradeName: exam.gradeName,
    sectionName: exam.sectionName,
    generalInstructions: published.meta.generalInstructions,
    rows: pdfRowsFromSnapshot(published.rows),
  })
}

export function timetableContentHash(examinationId: string, version: number, rows: TimetableScheduleSnapshotRow[]): string {
  const payload = JSON.stringify({ examinationId, version, rows })
  return createHash("sha256").update(payload).digest("hex")
}