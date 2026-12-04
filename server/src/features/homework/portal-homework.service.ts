import type { ResolvedSchool } from "../../middleware/tenant-host"
import { todayInSchoolTimezone } from "../../lib/school-dates"
import { ApiError } from "../platform/errors"
import type { PortalFeaturesUser } from "../school/portal-features/service"
import { contextStudentId, studentPlacement } from "../school/portal-features/service"
import * as attachments from "./homework-attachments.service"
import { assertSectionBelongsToSchool, listTeacherHomeworkScopes } from "./homework-authorization"
import { and, eq } from "drizzle-orm"
import { getDb } from "../../db"
import { sectionHomework } from "../../db/schema"
import type { HomeworkCreate, HomeworkUpdate } from "./homework.schemas"
import * as homework from "./homework.service"

type ActorMeta = { ipAddress?: string; userAgent?: string; correlationId?: string }
type PortalSessionSlice = { selectedStudentId: string | null }

export async function portalTeacherScopes(school: ResolvedSchool, staffId: string, academicYearId: string) {
  return homework.teacherHomeworkScopes(school, staffId, academicYearId)
}

export async function portalTeacherListHomework(
  school: ResolvedSchool,
  staffId: string,
  input: { academicYearId: string; gradeId: string; sectionId: string; date: string },
) {
  const scopes = await listTeacherHomeworkScopes(school.id, staffId, input.academicYearId)
  const allowed = scopes.sections.some(
    (row) => row.sectionId === input.sectionId && row.gradeId === input.gradeId,
  )
  if (!allowed) {
    throw new ApiError(403, "FORBIDDEN", "You are not assigned to this section.")
  }
  await assertSectionBelongsToSchool(school.id, input.academicYearId, input.gradeId, input.sectionId)

  return {
    date: input.date,
    items: await homework.listHomeworkForDay(school, { ...input, includeArchived: false }),
  }
}

export async function portalTeacherCreateHomework(
  school: ResolvedSchool,
  staffId: string,
  body: HomeworkCreate,
  meta: ActorMeta,
) {
  return homework.createHomeworkTeacher(school, staffId, body, meta)
}

export async function portalTeacherUpdateHomework(
  school: ResolvedSchool,
  staffId: string,
  homeworkId: string,
  body: HomeworkUpdate,
  meta: ActorMeta,
) {
  return homework.updateHomeworkTeacher(school, staffId, homeworkId, body, meta)
}

export async function portalTeacherPublishHomework(
  school: ResolvedSchool,
  staffId: string,
  homeworkId: string,
  meta: ActorMeta,
) {
  return homework.publishHomework(school, { kind: "staff", id: staffId }, homeworkId, meta)
}

export async function portalStudentParentHomework(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  dateInput?: string,
) {
  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.sectionId || !placement.gradeId) {
    throw new ApiError(404, "NO_CLASS", "This student is not enrolled in a class for the active year.")
  }
  const date = dateInput ?? todayInSchoolTimezone()
  const payload = await homework.portalHomeworkForStudentSection(school, {
    academicYearId: placement.academicYear.id,
    gradeId: placement.gradeId,
    sectionId: placement.sectionId,
    date,
  })
  return {
    ...payload,
    context: {
      studentId: placement.studentId,
      displayName: placement.displayName,
      classLabel: placement.classLabel,
      sectionLabel: placement.sectionLabel,
    },
  }
}

export async function portalDownloadHomeworkAttachment(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  homeworkId: string,
  attachmentId: string,
) {
  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.sectionId) {
    throw new ApiError(404, "NO_CLASS", "This student is not enrolled in a class for the active year.")
  }
  const [row] = await getDb()
    .select({ id: sectionHomework.id, sectionId: sectionHomework.sectionId, status: sectionHomework.status })
    .from(sectionHomework)
    .where(and(eq(sectionHomework.schoolId, school.id), eq(sectionHomework.id, homeworkId)))
    .limit(1)
  if (!row || row.sectionId !== placement.sectionId || row.status !== "published") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this homework attachment.")
  }

  return attachments.presignedHomeworkAttachmentDownload(school, homeworkId, attachmentId)
}