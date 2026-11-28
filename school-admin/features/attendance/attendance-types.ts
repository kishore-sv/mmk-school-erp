export type AttendanceRecordStatus = "present" | "absent" | "late" | "half_day" | "leave" | "excused"

export type AttendanceDayContext = {
  date: string
  dayOfWeek: number
  isWorkingDay: boolean
  isHoliday: boolean
  holidayTitle: string | null
  canMarkAttendance: boolean
  blockReason: string | null
}

export type AttendanceSession = {
  id: string
  academicYearId: string
  sessionKind: "student_section" | "teacher"
  sectionId: string | null
  date: string
  status: "draft" | "submitted"
  note: string | null
  submittedAt: string | null
}

export type AcademicYear = {
  id: string
  name: string
  code: string
  status: string
  startDate: string
  endDate: string
}

export type Grade = { id: string; name: string; code: string; status: string; displayOrder: number }
export type Section = {
  id: string
  academicYearId: string
  gradeId: string
  name: string
  code: string
  status: string
}

export const attendanceStatusLabels: Record<AttendanceRecordStatus, string> = {
  present: "Present (full day)",
  absent: "Absent",
  late: "Late",
  half_day: "Present (half day)",
  leave: "Leave",
  excused: "Excused",
}