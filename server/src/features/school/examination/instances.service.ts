import { and, asc, count, desc, eq, ilike, inArray, or } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  examStructureEntries,
  examStructureEntrySubjects,
  examStructureSubjectComponents,
  examinationSubjectComponents,
  examinationSubjectConfigs,
  examinations,
  grades,
  sections,
  subjects,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { assertSectionScope, getStructureEntry } from "./context"
import type {
  ExaminationCreate,
  ExaminationListQuery,
  ExaminationSubjectSchedule,
  ExaminationUpdate,
  MarksWindowBody,
} from "./examination.schemas"
import { notifyExaminationMarksEntryOpened } from "../academic-notifications/examination-notifications.service"
import { ensureMarksAssignmentsForExamination } from "./marks.service"

type ExamRow = typeof examinations.$inferSelect

const ALLOWED_STATUS: Record<string, string[]> = {
  draft: ["scheduled", "marks_entry_open", "archived"],
  scheduled: ["ongoing", "marks_entry_open", "draft", "archived"],
  ongoing: ["marks_entry_open", "marks_entry_closed", "archived"],
  marks_entry_open: ["marks_entry_closed", "under_review"],
  marks_entry_closed: ["marks_entry_open", "under_review"],
  under_review: ["approved", "marks_entry_open"],
  approved: ["published", "under_review"],
  published: ["completed"],
  completed: ["archived"],
  archived: [],
}

function examinationPublic(
  row: ExamRow,
  labels: {
    yearName: string
    gradeName: string
    sectionName: string
    structureName: string
    subjectCount: number
    submissionProgress?: { submitted: number; total: number }
  },
) {
  return {
    id: row.id,
    academicYearId: row.academicYearId,
    academicYearName: labels.yearName,
    gradeId: row.gradeId,
    gradeName: labels.gradeName,
    sectionId: row.sectionId,
    sectionName: labels.sectionName,
    structureEntryId: row.structureEntryId,
    structureName: labels.structureName,
    examStartDate: row.examStartDate,
    examEndDate: row.examEndDate,
    description: row.description,
    marksEntryOpensAt: row.marksEntryOpensAt?.toISOString() ?? null,
    marksEntryClosesAt: row.marksEntryClosesAt?.toISOString() ?? null,
    status: row.status,
    subjectCount: labels.subjectCount,
    submissionProgress: labels.submissionProgress ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function copySubjectsFromStructure(schoolId: string, examinationId: string, structureEntryId: string) {
  const db = getDb()
  const structureSubjects = await db
    .select()
    .from(examStructureEntrySubjects)
    .where(
      and(
        eq(examStructureEntrySubjects.schoolId, schoolId),
        eq(examStructureEntrySubjects.structureEntryId, structureEntryId),
      ),
    )
  const structureSubjectIds = structureSubjects.map((item) => item.id)
  const components =
    structureSubjectIds.length > 0
      ? await db
          .select()
          .from(examStructureSubjectComponents)
          .where(
            and(
              eq(examStructureSubjectComponents.schoolId, schoolId),
              inArray(examStructureSubjectComponents.structureEntrySubjectId, structureSubjectIds),
            ),
          )
      : []
  for (const subject of structureSubjects) {
    const [config] = await db
      .insert(examinationSubjectConfigs)
      .values({
        schoolId,
        examinationId,
        subjectId: subject.subjectId,
        maxMarks: subject.maxMarks,
        passingMarks: subject.passingMarks,
        includeInFinal: subject.includeInFinal,
        instructions: subject.instructions,
      })
      .returning()
    if (!config) {
      continue
    }
    const subjectComponents = components.filter((item) => item.structureEntrySubjectId === subject.id)
    if (subjectComponents.length > 0) {
      await db.insert(examinationSubjectComponents).values(
        subjectComponents.map((component) => ({
          schoolId,
          examinationSubjectConfigId: config.id,
          name: component.name,
          maxMarks: component.maxMarks,
          displayOrder: component.displayOrder,
        })),
      )
    }
  }
}

function assertStatusTransition(current: string, next: string) {
  const allowed = ALLOWED_STATUS[current] ?? []
  if (current !== next && !allowed.includes(next)) {
    throw new ApiError(400, "INVALID_STATUS", `Cannot change examination status from ${current} to ${next}.`)
  }
}

export async function listExaminations(school: ResolvedSchool, query: ExaminationListQuery) {
  const db = getDb()
  const filters = [eq(examinations.schoolId, school.id)]
  if (query.academicYearId) {
    filters.push(eq(examinations.academicYearId, query.academicYearId))
  }
  if (query.gradeId) {
    filters.push(eq(examinations.gradeId, query.gradeId))
  }
  if (query.sectionId) {
    filters.push(eq(examinations.sectionId, query.sectionId))
  }
  if (query.structureEntryId) {
    filters.push(eq(examinations.structureEntryId, query.structureEntryId))
  }
  if (query.status) {
    filters.push(eq(examinations.status, query.status))
  }
  if (query.q) {
    const pattern = `%${query.q.replace(/[%_]/g, "")}%`
    filters.push(
      or(ilike(examStructureEntries.name, pattern), ilike(examStructureEntries.code, pattern))!,
    )
  }
  const whereClause = and(...filters)
  const total = Number(
    (
      await db
        .select({ total: count() })
        .from(examinations)
        .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
        .where(whereClause)
    )[0]?.total ?? 0,
  )
  const offset = (query.page - 1) * query.pageSize
  const rows = await db
    .select({
      examination: examinations,
      yearName: academicYears.name,
      gradeName: grades.name,
      sectionName: sections.name,
      structureName: examStructureEntries.name,
    })
    .from(examinations)
    .innerJoin(academicYears, eq(academicYears.id, examinations.academicYearId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .where(whereClause)
    .orderBy(desc(examinations.createdAt), asc(examStructureEntries.displayOrder))
    .limit(query.pageSize)
    .offset(offset)

  const examIds = rows.map((row) => row.examination.id)
  const subjectCounts =
    examIds.length > 0
      ? await db
          .select({
            examinationId: examinationSubjectConfigs.examinationId,
            total: count(),
          })
          .from(examinationSubjectConfigs)
          .where(
            and(
              eq(examinationSubjectConfigs.schoolId, school.id),
              inArray(examinationSubjectConfigs.examinationId, examIds),
            ),
          )
          .groupBy(examinationSubjectConfigs.examinationId)
      : []
  const subjectCountByExam = new Map(subjectCounts.map((row) => [row.examinationId, Number(row.total)]))

  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    items: rows.map((row) =>
      examinationPublic(row.examination, {
        yearName: row.yearName,
        gradeName: row.gradeName,
        sectionName: row.sectionName,
        structureName: row.structureName,
        subjectCount: subjectCountByExam.get(row.examination.id) ?? 0,
      }),
    ),
  }
}

export async function getExaminationDetail(school: ResolvedSchool, examinationId: string) {
  const db = getDb()
  const [row] = await db
    .select({
      examination: examinations,
      yearName: academicYears.name,
      gradeName: grades.name,
      sectionName: sections.name,
      structureName: examStructureEntries.name,
    })
    .from(examinations)
    .innerJoin(academicYears, eq(academicYears.id, examinations.academicYearId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, examinationId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  const subjectsRows = await db
    .select({
      config: examinationSubjectConfigs,
      subjectName: subjects.name,
      subjectCode: subjects.code,
    })
    .from(examinationSubjectConfigs)
    .innerJoin(subjects, eq(subjects.id, examinationSubjectConfigs.subjectId))
    .where(
      and(
        eq(examinationSubjectConfigs.schoolId, school.id),
        eq(examinationSubjectConfigs.examinationId, examinationId),
      ),
    )
  const configIds = subjectsRows.map((item) => item.config.id)
  const components =
    configIds.length > 0
      ? await db
          .select()
          .from(examinationSubjectComponents)
          .where(
            and(
              eq(examinationSubjectComponents.schoolId, school.id),
              inArray(examinationSubjectComponents.examinationSubjectConfigId, configIds),
            ),
          )
      : []
  const componentsByConfig = new Map<string, typeof components>()
  for (const component of components) {
    const list = componentsByConfig.get(component.examinationSubjectConfigId) ?? []
    list.push(component)
    componentsByConfig.set(component.examinationSubjectConfigId, list)
  }
  return {
    examination: examinationPublic(row.examination, {
      yearName: row.yearName,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      structureName: row.structureName,
      subjectCount: subjectsRows.length,
    }),
    subjects: subjectsRows.map(({ config, subjectName, subjectCode }) => ({
      subjectId: config.subjectId,
      subjectName,
      subjectCode,
      maxMarks: config.maxMarks,
      passingMarks: config.passingMarks,
      includeInFinal: config.includeInFinal,
      instructions: config.instructions,
      examDate: config.examDate,
      examStartTime: config.examStartTime,
      examEndTime: config.examEndTime,
      roomName: config.roomName,
      scheduleInstructions: config.scheduleInstructions,
      components: (componentsByConfig.get(config.id) ?? []).map((item) => ({
        name: item.name,
        maxMarks: item.maxMarks,
        displayOrder: item.displayOrder,
      })),
    })),
  }
}

export async function createExamination(
  school: ResolvedSchool,
  actorId: string,
  body: ExaminationCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertSectionScope(school.id, body.academicYearId, body.gradeId, body.sectionId)
  const structure = await getStructureEntry(school, body.structureEntryId)
  if (
    structure.academicYearId !== body.academicYearId ||
    structure.gradeId !== body.gradeId ||
    structure.sectionId !== body.sectionId
  ) {
    throw new ApiError(400, "STRUCTURE_MISMATCH", "The selected structure does not belong to this class and section.")
  }
  if (body.marksEntryOpensAt && body.marksEntryClosesAt) {
    if (new Date(body.marksEntryOpensAt) >= new Date(body.marksEntryClosesAt)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Marks entry must close after it opens.")
    }
  }
  const db = getDb()
  const [row] = await db
    .insert(examinations)
    .values({
      schoolId: school.id,
      academicYearId: body.academicYearId,
      gradeId: body.gradeId,
      sectionId: body.sectionId,
      structureEntryId: body.structureEntryId,
      examStartDate: body.examStartDate ?? null,
      examEndDate: body.examEndDate ?? null,
      description: body.description?.trim() || null,
      marksEntryOpensAt: body.marksEntryOpensAt ? new Date(body.marksEntryOpensAt) : null,
      marksEntryClosesAt: body.marksEntryClosesAt ? new Date(body.marksEntryClosesAt) : null,
      status: "draft",
    })
    .returning()
  if (!row) {
    throw new ApiError(500, "INTERNAL_ERROR", "The examination could not be created.")
  }
  await copySubjectsFromStructure(school.id, row.id, body.structureEntryId)
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.created",
    entityType: "examination",
    entityId: row.id,
    afterData: { structureEntryId: body.structureEntryId },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getExaminationDetail(school, row.id)
}

export async function updateExamination(
  school: ResolvedSchool,
  actorId: string,
  examinationId: string,
  body: ExaminationUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  const [current] = await db
    .select()
    .from(examinations)
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, examinationId)))
    .limit(1)
  if (!current) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  if (body.status) {
    assertStatusTransition(current.status, body.status)
  }
  if (body.marksEntryOpensAt && body.marksEntryClosesAt) {
    if (new Date(body.marksEntryOpensAt) >= new Date(body.marksEntryClosesAt)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Marks entry must close after it opens.")
    }
  }
  const [row] = await db
    .update(examinations)
    .set({
      examStartDate: body.examStartDate !== undefined ? body.examStartDate ?? null : current.examStartDate,
      examEndDate: body.examEndDate !== undefined ? body.examEndDate ?? null : current.examEndDate,
      description: body.description !== undefined ? body.description?.trim() || null : current.description,
      marksEntryOpensAt:
        body.marksEntryOpensAt !== undefined
          ? body.marksEntryOpensAt
            ? new Date(body.marksEntryOpensAt)
            : null
          : current.marksEntryOpensAt,
      marksEntryClosesAt:
        body.marksEntryClosesAt !== undefined
          ? body.marksEntryClosesAt
            ? new Date(body.marksEntryClosesAt)
            : null
          : current.marksEntryClosesAt,
      status: body.status ?? current.status,
      updatedAt: new Date(),
    })
    .where(and(eq(examinations.id, examinationId), eq(examinations.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  const marksEntryJustOpened = row.status === "marks_entry_open" && current.status !== "marks_entry_open"
  if (marksEntryJustOpened) {
    await ensureMarksAssignmentsForExamination(school, row.id)
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.updated",
    entityType: "examination",
    entityId: examinationId,
    beforeData: { status: current.status },
    afterData: { status: row.status },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  if (marksEntryJustOpened) {
    await notifyExaminationMarksEntryOpened(school, examinationId, row.updatedAt)
  }
  return getExaminationDetail(school, examinationId)
}

export async function updateExaminationSchedule(
  school: ResolvedSchool,
  actorId: string,
  examinationId: string,
  body: ExaminationSubjectSchedule,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  const [exam] = await db
    .select()
    .from(examinations)
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, examinationId)))
    .limit(1)
  if (!exam) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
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
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.schedule_updated",
    entityType: "examination",
    entityId: examinationId,
    afterData: { subjectCount: body.subjects.length },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getExaminationDetail(school, examinationId)
}

export async function updateMarksEntryWindow(
  school: ResolvedSchool,
  actorId: string,
  examinationId: string,
  body: MarksWindowBody,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  if (new Date(body.marksEntryOpensAt) >= new Date(body.marksEntryClosesAt)) {
    throw new ApiError(400, "VALIDATION_ERROR", "Marks entry must close after it opens.")
  }
  return updateExamination(
    school,
    actorId,
    examinationId,
    {
      marksEntryOpensAt: body.marksEntryOpensAt,
      marksEntryClosesAt: body.marksEntryClosesAt,
    },
    meta,
  )
}
