import { mobileApi } from "../api/client"
import type { HomeworkDailyResponse, HomeworkItem, TeacherHomeworkScopes } from "../../types/homework"

export async function fetchHomeworkDaily(schoolCode: string, accessToken: string, date?: string) {
  const qs = date ? `?date=${encodeURIComponent(date)}` : ""
  return mobileApi<HomeworkDailyResponse>(`/v1/mobile/portal/homework/daily${qs}`, {
    schoolCode,
    accessToken,
  })
}

export async function fetchHomeworkAttachmentDownload(
  schoolCode: string,
  accessToken: string,
  homeworkId: string,
  attachmentId: string,
) {
  return mobileApi<{ url: string; expiresAt: string }>(
    `/v1/mobile/portal/homework/attachments/${homeworkId}/${attachmentId}/download`,
    { schoolCode, accessToken },
  )
}

export async function fetchTeacherHomeworkActiveYear(schoolCode: string, accessToken: string) {
  return mobileApi<{ academicYear: { id: string; name: string } }>(
    "/v1/mobile/portal/homework/teacher/active-year",
    { schoolCode, accessToken },
  )
}

export async function fetchTeacherHomeworkScopes(schoolCode: string, accessToken: string, academicYearId: string) {
  const qs = new URLSearchParams({ academicYearId })
  return mobileApi<TeacherHomeworkScopes>(`/v1/mobile/portal/homework/teacher/scopes?${qs}`, {
    schoolCode,
    accessToken,
  })
}

export async function fetchTeacherHomeworkDaily(
  schoolCode: string,
  accessToken: string,
  input: { academicYearId: string; gradeId: string; sectionId: string; date: string },
) {
  const qs = new URLSearchParams(input)
  return mobileApi<HomeworkDailyResponse>(`/v1/mobile/portal/homework/teacher/daily?${qs}`, {
    schoolCode,
    accessToken,
  })
}

export async function createTeacherHomework(
  schoolCode: string,
  accessToken: string,
  body: {
    academicYearId: string
    gradeId: string
    sectionId: string
    subjectId: string
    title: string
    description: string
    homeworkDate: string
    status?: "draft" | "published"
  },
) {
  return mobileApi<{ homework: HomeworkItem & { status: string } }>("/v1/mobile/portal/homework/teacher", {
    schoolCode,
    accessToken,
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function publishTeacherHomework(schoolCode: string, accessToken: string, homeworkId: string) {
  return mobileApi<{ homework: HomeworkItem & { status: string } }>(
    `/v1/mobile/portal/homework/teacher/${homeworkId}/publish`,
    {
      schoolCode,
      accessToken,
      method: "POST",
      body: "{}",
    },
  )
}