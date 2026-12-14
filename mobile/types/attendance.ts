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

export type PortalAttendanceDay = {
  date: string
  dayOfWeek: number
  isWorkingDay: boolean
  isHoliday: boolean
  holidayTitle: string | null
  status: AttendanceRecordStatus | null
}

export type PortalAttendanceMonth = {
  view: "parent" | "student"
  contextLabel: string | null
  academicYear: { id: string; name: string }
  student: {
    studentId: string
    displayName: string
    rollNumber: string | null
    classLabel: string | null
    sectionLabel: string | null
  }
  month: { year: number; month: number; from: string; to: string }
  yearSummary: {
    from: string
    to: string
    academicYearName: string
    present: number
    absent: number
    totalClasses: number
    percent: number
  }
  summary: {
    present: number
    absent: number
    late: number
    half_day: number
    leave: number
    excused: number
    unmarked: number
    holiday: number
    nonWorking: number
  }
  days: PortalAttendanceDay[]
}

export type ClassTeacherSection = {
  sectionId: string
  gradeId: string
  label: string
}

export type ClassTeacherSectionsResponse = {
  academicYear: { id: string; name: string }
  sections: ClassTeacherSection[]
}

export type StudentRegisterRow = {
  enrollmentId: string
  studentId: string
  rollNumber: string
  displayName: string
  status: AttendanceRecordStatus
}

export type ClassTeacherRegisterResponse = {
  context: AttendanceDayContext
  section: { label: string }
  session: AttendanceSession | null
  students: StudentRegisterRow[]
}