import { api } from "@/lib/api"
import type { HomeworkItem, HomeworkSubjectOption } from "./types"

export async function listHomework(input: {
  academicYearId: string
  gradeId: string
  sectionId: string
  date: string
  includeArchived?: boolean
}) {
  const params = new URLSearchParams({
    academicYearId: input.academicYearId,
    gradeId: input.gradeId,
    sectionId: input.sectionId,
    date: input.date,
    includeArchived: input.includeArchived ? "true" : "false",
  })
  return api<{ items: HomeworkItem[] }>(`/homework?${params}`)
}

export async function listHomeworkSubjects(input: {
  academicYearId: string
  gradeId: string
  sectionId: string
}) {
  const params = new URLSearchParams(input)
  return api<{ subjects: HomeworkSubjectOption[] }>(`/homework/section-subjects?${params}`)
}

export async function createHomework(body: {
  academicYearId: string
  gradeId: string
  sectionId: string
  subjectId: string
  teacherId?: string | null
  title: string
  description: string
  homeworkDate: string
  status?: "draft" | "published"
}) {
  return api<{ homework: HomeworkItem }>("/homework", { method: "POST", body: JSON.stringify(body) })
}

export async function updateHomework(
  id: string,
  body: Partial<{
    subjectId: string
    teacherId: string | null
    title: string
    description: string
    homeworkDate: string
    status: "draft" | "published"
  }>,
) {
  return api<{ homework: HomeworkItem }>(`/homework/${id}`, { method: "PATCH", body: JSON.stringify(body) })
}

export async function archiveHomework(id: string) {
  return api<{ homework: HomeworkItem }>(`/homework/${id}/archive`, { method: "POST", body: "{}" })
}

export async function publishHomework(id: string) {
  return api<{ homework: HomeworkItem }>(`/homework/${id}/publish`, { method: "POST", body: "{}" })
}

export async function homeworkAttachmentIntent(
  homeworkId: string,
  input: { contentType: string; contentLength: number; displayName: string },
) {
  return api<{
    uploadId: string
    presigned: { url: string; headers?: Record<string, string> }
    displayName: string
  }>(`/homework/${homeworkId}/attachments/intent`, {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function completeHomeworkAttachment(homeworkId: string, uploadId: string, displayName: string) {
  return api<{ attachmentId: string; displayName: string }>(
    `/homework/${homeworkId}/attachments/uploads/${uploadId}/complete`,
    {
      method: "POST",
      body: JSON.stringify({ displayName }),
    },
  )
}