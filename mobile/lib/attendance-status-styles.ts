import type { AttendanceRecordStatus } from "../types/attendance"

export const attendanceStatusLabels: Record<AttendanceRecordStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  half_day: "Half day",
  leave: "Leave",
  excused: "Excused",
}

export const attendanceStatusColors: Record<AttendanceRecordStatus, string> = {
  present: "#22c55e",
  absent: "#ef4444",
  late: "#f59e0b",
  half_day: "#10b981",
  leave: "#3b82f6",
  excused: "#8b5cf6",
}

export const ATTENDANCE_STATUS_OPTIONS: AttendanceRecordStatus[] = [
  "present",
  "absent",
  "late",
  "half_day",
  "leave",
  "excused",
]