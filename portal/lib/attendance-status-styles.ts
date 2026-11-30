import type { AttendanceRecordStatus } from "@/features/attendance/attendance-types"

export const attendanceStatusClassNames: Record<AttendanceRecordStatus, string> = {
  present: "border-green-500 bg-green-500/10 text-green-700 dark:text-green-400",
  absent: "border-red-500 bg-red-500/10 text-red-700 dark:text-red-400",
  late: "border-amber-500 bg-amber-500/10 text-amber-800 dark:text-amber-400",
  half_day: "border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-400",
  leave: "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  excused: "border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-400",
}

export const attendanceStatusLabels: Record<AttendanceRecordStatus, string> = {
  present: "Present (full day)",
  absent: "Absent",
  late: "Late",
  half_day: "Present (half day)",
  leave: "Leave",
  excused: "Excused",
}

export function normalizeAttendanceRecordStatus(value: string): AttendanceRecordStatus | null {
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_")
  if (normalized in attendanceStatusClassNames) {
    return normalized as AttendanceRecordStatus
  }
  return null
}