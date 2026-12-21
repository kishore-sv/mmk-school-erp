import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm"

import { getDb } from "../../db"
import {
  grades,
  homeworkAttachments,
  sectionHomework,
  sections,
  staffProfiles,
  subjects,
  timetableEntries,
} from "../../db/schema"
import type { ResolvedSchool } from "../../middleware/tenant-host"
import { todayInSchoolTimezone } from "../../lib/school-dates"
import { ApiError } from "../platform/errors"
import { insertSchoolAudit } from "../school/audit"
import {
  assertSectionBelongsToSchool,
  assertTeacherCanManageHomework,
  listTeacherHomeworkScopes,
} from "./homework-authorization"
import type { HomeworkCreate, HomeworkUpdate } from "./homework.schemas"
import { notifyHomeworkPublishedIfNeeded } from "./homework-notifications.service"

type ActorMeta = { ipAddress?: string; userAgent?: string; correlationId?: string }

type AdminActor = { kind: "school_admin"; id: string }
type StaffActor = { kind: "staff"; id: string }

export async function listSubjectsForSection(
  school: ResolvedSchool,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  await assertSectionBelongsToSchool(school.id, academicYearId, gradeId, sectionId)
  const db = getDb()
  const fromTimetable = await db
    .selectDistinct({ id: subjects.id, name: subjects.name, code: subjects.code })
    .from(timetableEntries)
    .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
    .where(
      and(
        eq(timetableEntries.schoolId, school.id),
        eq(timetableEntries.academicYearId, academicYearId),
        eq(timetableEntries.sectionId, sectionId),
        eq(timetableEntries.status, "active"),
        eq(subjects.status, "active"),
      ),
    )
    .orderBy(asc(subjects.name))

  if (fromTimetable.length > 0) {
    return fromTimetable
  }

  return db
    .select({ id: subjects.id, name: subjects.name, code: subjects.code })
    .from(subjects)
    .where(and(eq(subjects.schoolId, school.id), eq(subjects.status, "active")))
    .orderBy(asc(subjects.name))
}

async function homeworkRowOrThrow(schoolId: string, homeworkId: string) {
  const db = getDb()
  const [row] = await db
    .select()
    .from(sectionHomework)
    .where(and(eq(sectionHomework.schoolId, schoolId), eq(sectionHomework.id, homeworkId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Homework was not found.")
  }
  return row
}

async function mapHomeworkList(schoolId: string, ids: string[]) {
  if (ids.length === 0) {
    return []
  }
  const db = getDb()
  const rows = await db
    .select({
      homework: sectionHomework,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      gradeName: grades.name,
      sectionName: sections.name,
      teacherName: staffProfiles.displayName,
    })
    .from(sectionHomework)
    .innerJoin(subjects, eq(subjects.id, sectionHomework.subjectId))
    .innerJoin(grades, eq(grades.id, sectionHomework.gradeId))
    .innerJoin(sections, eq(sections.id, sectionHomework.sectionId))
    .leftJoin(staffProfiles, eq(staffProfiles.id, sectionHomework.teacherId))
    .where(and(eq(sectionHomework.schoolId, schoolId), inArray(sectionHomework.id, ids)))
    .orderBy(asc(subjects.name))

  const attachments = await db
    .select({
      homeworkId: homeworkAttachments.homeworkId,
      id: homeworkAttachments.id,
      displayName: homeworkAttachments.displayName,
      sortOrder: homeworkAttachments.sortOrder,
    })
    .from(homeworkAttachments)
    .where(
      and(
        eq(homeworkAttachments.schoolId, schoolId),
        inArray(homeworkAttachments.homeworkId, ids),
        isNull(homeworkAttachments.removedAt),
      ),
    )
    .orderBy(asc(homeworkAttachments.sortOrder))

  const attachmentsByHomework = new Map<string, typeof attachments>()
  for (const attachment of attachments) {
    const list = attachmentsByHomework.get(attachment.homeworkId) ?? []
    list.push(attachment)
    attachmentsByHomework.set(attachment.homeworkId, list)
  }

  return rows.map((row) => ({
    id: row.homework.id,
    academicYearId: row.homework.academicYearId,
    gradeId: row.homework.gradeId,
    sectionId: row.homework.sectionId,
    subjectId: row.homework.subjectId,
    subjectName: row.subjectName,
    subjectCode: row.subjectCode,
    gradeName: row.gradeName,
    sectionName: row.sectionName,
    teacherId: row.homework.teacherId,
    teacherName: row.teacherName,
    title: row.homework.title,
    description: row.homework.description,
    homeworkDate: row.homework.homeworkDate,
    status: row.homework.status,
    createdByKind: row.homework.createdByKind,
    createdById: row.homework.createdById,
    updatedByKind: row.homework.updatedByKind,
    updatedById: row.homework.updatedById,
    publishedAt: row.homework.publishedAt?.toISOString() ?? null,
    archivedAt: row.homework.archivedAt?.toISOString() ?? null,
    createdAt: row.homework.createdAt.toISOString(),
    updatedAt: row.homework.updatedAt.toISOString(),
    attachments: (attachmentsByHomework.get(row.homework.id) ?? []).map((item) => ({
      id: item.id,
      displayName: item.displayName,
      sortOrder: item.sortOrder,
    })),
  }))
}

export async function listHomeworkForDay(
  school: ResolvedSchool,
  input: {
    academicYearId: string
    gradeId: string
    sectionId: string
    date: string
    includeArchived?: boolean
    publishedOnly?: boolean
  },
) {
  await assertSectionBelongsToSchool(school.id, input.academicYearId, input.gradeId, input.sectionId)
  const db = getDb()
  const statuses = input.includeArchived ? (["draft", "published", "archived"] as const) : (["draft", "published"] as const)
  const rows = await db
    .select({ id: sectionHomework.id })
    .from(sectionHomework)
    .where(
      and(
        eq(sectionHomework.schoolId, school.id),
        eq(sectionHomework.academicYearId, input.academicYearId),
        eq(sectionHomework.sectionId, input.sectionId),
        eq(sectionHomework.homeworkDate, input.date),
        inArray(sectionHomework.status, [...statuses]),
        input.publishedOnly ? eq(sectionHomework.status, "published") : undefined,
      ),
    )
    .orderBy(desc(sectionHomework.updatedAt))
  return mapHomeworkList(school.id, rows.map((row) => row.id))
}

export async function createHomeworkAdmin(
  school: ResolvedSchool,
  adminId: string,
  body: HomeworkCreate,
  meta: ActorMeta,
) {
  await assertSectionBelongsToSchool(school.id, body.academicYearId, body.gradeId, body.sectionId)
  const db = getDb()
  const [subject] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(and(eq(subjects.schoolId, school.id), eq(subjects.id, body.subjectId), eq(subjects.status, "active")))
    .limit(1)
  if (!subject) {
    throw new ApiError(404, "NOT_FOUND", "The subject was not found.")
  }
  if (body.teacherId) {
    const [teacher] = await db
      .select({ id: staffProfiles.id })
      .from(staffProfiles)
      .where(and(eq(staffProfiles.schoolId, school.id), eq(staffProfiles.id, body.teacherId)))
      .limit(1)
    if (!teacher) {
      throw new ApiError(404, "NOT_FOUND", "The teacher was not found.")
    }
  }

  const status = body.status ?? "published"
  const now = new Date()
  const [created] = await db
    .insert(sectionHomework)
    .values({
      schoolId: school.id,
      tenantId: school.tenantId,
      academicYearId: body.academicYearId,
      gradeId: body.gradeId,
      sectionId: body.sectionId,
      subjectId: body.subjectId,
      teacherId: body.teacherId ?? null,
      title: body.title,
      description: body.description,
      homeworkDate: body.homeworkDate,
      status,
      createdByKind: "school_admin",
      createdById: adminId,
      updatedByKind: "school_admin",
      updatedById: adminId,
      publishedAt: status === "published" ? now : null,
    })
    .returning()
  if (!created) {
    throw new ApiError(500, "INTERNAL_ERROR", "Homework could not be created.")
  }

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "homework.created",
    entityType: "section_homework",
    entityId: created.id,
    afterData: { homeworkDate: body.homeworkDate, sectionId: body.sectionId, subjectId: body.subjectId },
    ...meta,
  })

  await notifyHomeworkPublishedIfNeeded(school, created.id, "draft", status)

  const [mapped] = await mapHomeworkList(school.id, [created.id])
  return mapped!
}

export async function updateHomeworkAdmin(
  school: ResolvedSchool,
  adminId: string,
  homeworkId: string,
  body: HomeworkUpdate,
  meta: ActorMeta,
) {
  const existing = await homeworkRowOrThrow(school.id, homeworkId)
  if (existing.status === "archived") {
    throw new ApiError(409, "INVALID_STATE", "Archived homework cannot be edited.")
  }

  const nextScope = {
    academicYearId: existing.academicYearId,
    gradeId: existing.gradeId,
    sectionId: existing.sectionId,
    subjectId: body.subjectId ?? existing.subjectId,
  }
  await assertSectionBelongsToSchool(school.id, nextScope.academicYearId, nextScope.gradeId, nextScope.sectionId)

  const db = getDb()
  if (body.subjectId) {
    const [subject] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(and(eq(subjects.schoolId, school.id), eq(subjects.id, body.subjectId), eq(subjects.status, "active")))
      .limit(1)
    if (!subject) {
      throw new ApiError(404, "NOT_FOUND", "The subject was not found.")
    }
  }

  const status = body.status ?? existing.status
  const [updated] = await db
    .update(sectionHomework)
    .set({
      subjectId: body.subjectId ?? existing.subjectId,
      teacherId: body.teacherId !== undefined ? body.teacherId : existing.teacherId,
      title: body.title ?? existing.title,
      description: body.description ?? existing.description,
      homeworkDate: body.homeworkDate ?? existing.homeworkDate,
      status,
      updatedByKind: "school_admin",
      updatedById: adminId,
      publishedAt:
        status === "published" ? existing.publishedAt ?? new Date() : status === "draft" ? null : existing.publishedAt,
      updatedAt: new Date(),
    })
    .where(and(eq(sectionHomework.schoolId, school.id), eq(sectionHomework.id, homeworkId)))
    .returning()
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "Homework could not be updated.")
  }

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "homework.updated",
    entityType: "section_homework",
    entityId: homeworkId,
    afterData: body,
    ...meta,
  })

  await notifyHomeworkPublishedIfNeeded(school, homeworkId, existing.status, status)

  const [mapped] = await mapHomeworkList(school.id, [homeworkId])
  return mapped!
}

export async function archiveHomeworkAdmin(
  school: ResolvedSchool,
  adminId: string,
  homeworkId: string,
  meta: ActorMeta,
) {
  const existing = await homeworkRowOrThrow(school.id, homeworkId)
  if (existing.status === "archived") {
    return (await mapHomeworkList(school.id, [homeworkId]))[0]!
  }
  const db = getDb()
  await db
    .update(sectionHomework)
    .set({
      status: "archived",
      archivedAt: new Date(),
      archivedByKind: "school_admin",
      archivedById: adminId,
      updatedByKind: "school_admin",
      updatedById: adminId,
      updatedAt: new Date(),
    })
    .where(and(eq(sectionHomework.schoolId, school.id), eq(sectionHomework.id, homeworkId)))

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "homework.archived",
    entityType: "section_homework",
    entityId: homeworkId,
    ...meta,
  })

  const [mapped] = await mapHomeworkList(school.id, [homeworkId])
  return mapped!
}

export async function createHomeworkTeacher(
  school: ResolvedSchool,
  staffId: string,
  body: HomeworkCreate,
  meta: ActorMeta,
) {
  await assertTeacherCanManageHomework(school.id, staffId, {
    academicYearId: body.academicYearId,
    gradeId: body.gradeId,
    sectionId: body.sectionId,
    subjectId: body.subjectId,
  })

  const status = body.status ?? "draft"
  const db = getDb()
  const [created] = await db
    .insert(sectionHomework)
    .values({
      schoolId: school.id,
      tenantId: school.tenantId,
      academicYearId: body.academicYearId,
      gradeId: body.gradeId,
      sectionId: body.sectionId,
      subjectId: body.subjectId,
      teacherId: staffId,
      title: body.title,
      description: body.description,
      homeworkDate: body.homeworkDate,
      status,
      createdByKind: "staff",
      createdById: staffId,
      updatedByKind: "staff",
      updatedById: staffId,
      publishedAt: status === "published" ? new Date() : null,
    })
    .returning()
  if (!created) {
    throw new ApiError(500, "INTERNAL_ERROR", "Homework could not be created.")
  }

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: null,
    action: "homework.teacher_created",
    entityType: "section_homework",
    entityId: created.id,
    afterData: { staffId, homeworkDate: body.homeworkDate, sectionId: body.sectionId, subjectId: body.subjectId },
    ...meta,
  })

  await notifyHomeworkPublishedIfNeeded(school, created.id, "draft", status)

  const [mapped] = await mapHomeworkList(school.id, [created.id])
  return mapped!
}

export async function updateHomeworkTeacher(
  school: ResolvedSchool,
  staffId: string,
  homeworkId: string,
  body: HomeworkUpdate,
  meta: ActorMeta,
) {
  const existing = await homeworkRowOrThrow(school.id, homeworkId)
  if (existing.status === "archived") {
    throw new ApiError(409, "INVALID_STATE", "Archived homework cannot be edited.")
  }
  if (existing.createdByKind === "staff" && existing.createdById !== staffId) {
    throw new ApiError(403, "FORBIDDEN", "You can only edit homework you created.")
  }

  const scope = {
    academicYearId: existing.academicYearId,
    gradeId: existing.gradeId,
    sectionId: existing.sectionId,
    subjectId: body.subjectId ?? existing.subjectId,
  }
  await assertTeacherCanManageHomework(school.id, staffId, scope)
  if (body.subjectId && body.subjectId !== existing.subjectId) {
    await assertTeacherCanManageHomework(school.id, staffId, { ...scope, subjectId: body.subjectId })
  }

  const status = body.status ?? existing.status
  const db = getDb()
  const [updated] = await db
    .update(sectionHomework)
    .set({
      subjectId: body.subjectId ?? existing.subjectId,
      title: body.title ?? existing.title,
      description: body.description ?? existing.description,
      homeworkDate: body.homeworkDate ?? existing.homeworkDate,
      status,
      teacherId: staffId,
      updatedByKind: "staff",
      updatedById: staffId,
      publishedAt:
        status === "published" ? existing.publishedAt ?? new Date() : status === "draft" ? null : existing.publishedAt,
      updatedAt: new Date(),
    })
    .where(and(eq(sectionHomework.schoolId, school.id), eq(sectionHomework.id, homeworkId)))
    .returning()
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "Homework could not be updated.")
  }

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: null,
    action: "homework.teacher_updated",
    entityType: "section_homework",
    entityId: homeworkId,
    afterData: { staffId, ...body },
    ...meta,
  })

  await notifyHomeworkPublishedIfNeeded(school, homeworkId, existing.status, status)

  const [mapped] = await mapHomeworkList(school.id, [homeworkId])
  return mapped!
}

export async function publishHomework(
  school: ResolvedSchool,
  actor: AdminActor | StaffActor,
  homeworkId: string,
  meta: ActorMeta,
) {
  const existing = await homeworkRowOrThrow(school.id, homeworkId)
  if (existing.status === "archived") {
    throw new ApiError(409, "INVALID_STATE", "Archived homework cannot be published.")
  }
  if (actor.kind === "staff") {
    if (existing.createdByKind === "staff" && existing.createdById !== actor.id) {
      throw new ApiError(403, "FORBIDDEN", "You can only publish homework you created.")
    }
    await assertTeacherCanManageHomework(school.id, actor.id, {
      academicYearId: existing.academicYearId,
      gradeId: existing.gradeId,
      sectionId: existing.sectionId,
      subjectId: existing.subjectId,
    })
  }

  const db = getDb()
  await db
    .update(sectionHomework)
    .set({
      status: "published",
      publishedAt: existing.publishedAt ?? new Date(),
      updatedByKind: actor.kind,
      updatedById: actor.id,
      updatedAt: new Date(),
    })
    .where(and(eq(sectionHomework.schoolId, school.id), eq(sectionHomework.id, homeworkId)))

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actor.kind === "school_admin" ? actor.id : null,
    action: actor.kind === "school_admin" ? "homework.published" : "homework.teacher_published",
    entityType: "section_homework",
    entityId: homeworkId,
    afterData: actor.kind === "staff" ? { staffId: actor.id } : undefined,
    ...meta,
  })

  await notifyHomeworkPublishedIfNeeded(school, homeworkId, existing.status, "published")

  const [mapped] = await mapHomeworkList(school.id, [homeworkId])
  return mapped!
}

export async function teacherHomeworkScopes(school: ResolvedSchool, staffId: string, academicYearId: string) {
  return listTeacherHomeworkScopes(school.id, staffId, academicYearId)
}

export async function portalHomeworkForStudentSection(
  school: ResolvedSchool,
  input: { academicYearId: string; gradeId: string; sectionId: string; date?: string },
) {
  const date = input.date ?? todayInSchoolTimezone()
  const items = await listHomeworkForDay(school, {
    academicYearId: input.academicYearId,
    gradeId: input.gradeId,
    sectionId: input.sectionId,
    date,
    publishedOnly: true,
  })
  return { date, items }
}