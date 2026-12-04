import { marksResultStatusLabel } from "./marks-display"

export function formatExamResultStatus(status: string): string {
  const normalized = status.trim().toLowerCase().replace(/[\s-]+/g, "_")
  if (normalized === "pass" || normalized === "fail") {
    return normalized
  }
  return status.replaceAll("_", " ")
}

export function examResultStatusColors(status: string): { border: string; background: string; text: string } {
  const normalized = status.trim().toLowerCase().replace(/[\s-]+/g, "_")
  if (normalized === "pass") {
    return { border: "#22c55e", background: "#22c55e22", text: "#15803d" }
  }
  if (normalized === "fail") {
    return { border: "#ef4444", background: "#ef444422", text: "#b91c1c" }
  }
  return { border: "#d4d4d4", background: "#f5f5f5", text: "#525252" }
}

export function subjectMarksLine(subject: {
  obtained: number
  maxMarks: number
  percentage: number
  grade: string | null
  status: string
}): { primary: string; secondary: string | null } {
  const normalized = subject.status.trim().toLowerCase()
  if (normalized === "absent" || normalized === "exempt") {
    return { primary: marksResultStatusLabel(subject.status), secondary: null }
  }
  const marks = `${subject.obtained}/${subject.maxMarks}`
  const parts = [`${subject.percentage.toFixed(1)}%`]
  if (subject.grade) {
    parts.push(`Grade ${subject.grade}`)
  }
  return { primary: marks, secondary: parts.join(" · ") }
}