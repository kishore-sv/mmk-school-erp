import { mobileApi } from "../api/client"
import type { MarksDraftSaveBody, TeacherMarksQueue, TeacherMarksSubmission } from "../../types/marks"

export async function fetchTeacherMarksQueue(schoolCode: string, accessToken: string) {
  return mobileApi<TeacherMarksQueue>("/v1/mobile/portal/marks/queue", {
    schoolCode,
    accessToken,
  })
}

export async function fetchTeacherMarksSubmission(
  schoolCode: string,
  accessToken: string,
  submissionId: string,
) {
  return mobileApi<TeacherMarksSubmission>(`/v1/mobile/portal/marks/submissions/${submissionId}`, {
    schoolCode,
    accessToken,
  })
}

export async function saveTeacherMarksDraft(
  schoolCode: string,
  accessToken: string,
  submissionId: string,
  body: MarksDraftSaveBody,
) {
  return mobileApi<TeacherMarksSubmission>(`/v1/mobile/portal/marks/submissions/${submissionId}/draft`, {
    schoolCode,
    accessToken,
    method: "PUT",
    body: JSON.stringify(body),
  })
}

export async function submitTeacherMarks(schoolCode: string, accessToken: string, submissionId: string) {
  return mobileApi<TeacherMarksSubmission>(`/v1/mobile/portal/marks/submissions/${submissionId}/submit`, {
    schoolCode,
    accessToken,
    method: "POST",
    body: "{}",
  })
}