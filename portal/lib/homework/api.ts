import { portalApi } from "@/lib/api"

export type PortalHomeworkItem = {
  id: string
  subjectName: string
  subjectCode: string
  teacherName: string | null
  title: string
  description: string
  homeworkDate: string
  attachments: Array<{ id: string; displayName: string; sortOrder: number }>
}

export type PortalHomeworkDaily = {
  date: string
  items: PortalHomeworkItem[]
  context?: {
    studentId: string
    displayName: string
    classLabel: string | null
    sectionLabel: string | null
  }
}

export async function fetchDailyHomework(date?: string) {
  const query = date ? `?date=${encodeURIComponent(date)}` : ""
  return portalApi<PortalHomeworkDaily>(`/homework/daily${query}`)
}

export async function downloadHomeworkAttachment(homeworkId: string, attachmentId: string) {
  return portalApi<{ url: string; expiresAt: string }>(
    `/homework/attachments/${homeworkId}/${attachmentId}/download`,
  )
}

export async function fetchTeacherActiveYear() {
  return portalApi<{ academicYear: { id: string; name: string } }>("/homework/teacher/active-year")
}

export async function fetchTeacherScopes(academicYearId: string) {
  return portalApi<{
    sections: Array<{ gradeId: string; sectionId: string; label: string }>
    subjectsBySection: Record<string, Array<{ id: string; label: string }>>
  }>(`/homework/teacher/scopes?academicYearId=${encodeURIComponent(academicYearId)}`)
}

export async function fetchTeacherDailyHomework(input: {
  academicYearId: string
  gradeId: string
  sectionId: string
  date: string
}) {
  const params = new URLSearchParams(input)
  return portalApi<PortalHomeworkDaily>(`/homework/teacher/daily?${params}`)
}

export async function createTeacherHomework(body: {
  academicYearId: string
  gradeId: string
  sectionId: string
  subjectId: string
  title: string
  description: string
  homeworkDate: string
  status?: "draft" | "published"
}) {
  return portalApi<{ homework: PortalHomeworkItem & { status: string } }>("/homework/teacher", {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function updateTeacherHomework(
  id: string,
  body: Partial<{
    subjectId: string
    title: string
    description: string
    homeworkDate: string
    status: "draft" | "published"
  }>,
) {
  return portalApi<{ homework: PortalHomeworkItem & { status: string } }>(`/homework/teacher/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}

export async function publishTeacherHomework(id: string) {
  return portalApi<{ homework: PortalHomeworkItem & { status: string } }>(`/homework/teacher/${id}/publish`, {
    method: "POST",
    body: "{}",
  })
}

export async function teacherHomeworkAttachmentIntent(
  homeworkId: string,
  input: { contentType: string; contentLength: number; displayName: string },
) {
  return portalApi<{
    uploadId: string
    presigned: { url: string; headers?: Record<string, string> }
    displayName: string
  }>(`/homework/teacher/${homeworkId}/attachments/intent`, {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function completeTeacherHomeworkAttachment(
  homeworkId: string,
  uploadId: string,
  displayName: string,
) {
  return portalApi<{ attachmentId: string; displayName: string }>(
    `/homework/teacher/${homeworkId}/attachments/uploads/${uploadId}/complete`,
    {
      method: "POST",
      body: JSON.stringify({ displayName }),
    },
  )
}