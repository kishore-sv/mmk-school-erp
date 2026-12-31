import { ATTENDANCE_PRESENT_STATUSES } from "../analytics/analytics.helpers"
import type { AttendanceRecordStatus } from "./attendance.schemas"

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceRecordStatus, string> = {
  present: "Present (full day)",
  absent: "Absent",
  late: "Late",
  half_day: "Present (half day)",
  leave: "Leave",
  excused: "Excused",
}

export function isPresentStatus(status: AttendanceRecordStatus): boolean {
  return (ATTENDANCE_PRESENT_STATUSES as readonly string[]).includes(status)
}

export function attendancePercentage(marked: number, present: number): number | null {
  if (marked <= 0) {
    return null
  }
  return Math.round((present / marked) * 1000) / 10
}

export function reportTypeTitle(
  kind: "student" | "teacher",
  reportType: string,
): string {
  const studentTitles: Record<string, string> = {
    daily: "Daily Student Attendance Report",
    date_range: "Student Attendance Report (Date Range)",
    monthly_summary: "Monthly Student Attendance Summary",
    student_wise: "Student-wise Attendance Report",
    class_wise: "Class-wise Attendance Report",
  }
  const teacherTitles: Record<string, string> = {
    daily: "Daily Teacher Attendance Report",
    date_range: "Teacher Attendance Report (Date Range)",
    monthly_summary: "Monthly Teacher Attendance Summary",
    teacher_wise: "Teacher-wise Attendance Report",
  }
  return kind === "student" ? (studentTitles[reportType] ?? "Student Attendance Report") : (teacherTitles[reportType] ?? "Teacher Attendance Report")
}

export function safeFilenamePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/_+/g, "_").slice(0, 48)
}

export function buildAttendanceExportFilename(params: {
  kind: "student" | "teacher"
  fromDate: string
  toDate: string
  format: string
  suffix?: string
}): string {
  const prefix = params.kind === "student" ? "MMK_Student_Attendance" : "MMK_Teacher_Attendance"
  const range =
    params.fromDate === params.toDate
      ? params.fromDate
      : `${params.fromDate}_to_${params.toDate}`
  const extra = params.suffix ? `_${safeFilenamePart(params.suffix)}` : ""
  const ext = params.format === "csv" ? "csv" : params.format === "pdf" ? "pdf" : "xlsx"
  return `${prefix}_${range}${extra}.${ext}`
}