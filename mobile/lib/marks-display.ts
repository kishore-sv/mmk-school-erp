import type { MarksResultStatus, TeacherMarksSubmission } from "../types/marks"

export function formatMarksEntryWindow(iso: string | null): string | null {
  if (!iso) return null
  try {
    return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function formatWorkflowStatus(value: string): string {
  return value.replaceAll("_", " ")
}

export function marksResultStatusLabel(status: MarksResultStatus | string): string {
  if (status === "present") return "Present"
  if (status === "absent") return "Absent"
  if (status === "exempt") return "Exempt"
  return formatWorkflowStatus(status)
}

export const MARKS_RESULT_STATUSES: MarksResultStatus[] = ["present", "absent", "exempt"]

export function submissionProgressLabel(entered: number, eligible: number): string {
  if (eligible === 0) return "0 students"
  return `${entered}/${eligible} entered`
}

export function buildMarksDraftBody(detail: TeacherMarksSubmission) {
  return {
    results: detail.students.map((student) => ({
      studentEnrollmentId: student.enrollmentId,
      status: (student.status === "absent" || student.status === "exempt" ? student.status : "present") as MarksResultStatus,
      marksObtained: student.status === "present" ? student.marksObtained : null,
    })),
  }
}

export function normalizeMarksInput(raw: string, maxMarks: number): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0) return null
  if (maxMarks > 0 && parsed > maxMarks) return maxMarks
  return parsed
}