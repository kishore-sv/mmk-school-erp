export type PortalRole = "teacher" | "student" | "parent"

export type LinkedChild = {
  studentId: string
  displayName: string
  classLabel: string | null
  sectionLabel: string | null
  isPrimary: boolean
  photoUrl: string | null
}

export type PortalUser = {
  role: PortalRole
  accountId: string
  entityId: string
  loginUsername: string
  displayName: string
  subtitle: string
  mustChangePassword: boolean
  schoolId: string
  schoolCode: string
  schoolName: string
  schoolLogoUrl: string | null
  profilePhotoUrl: string | null
  selectedStudent?: LinkedChild | null
  linkedChildren?: LinkedChild[]
}

export type MobileSession = {
  accessToken: string
  refreshToken: string
  accessTokenExpiresIn: number
  absoluteExpiresAt: string
}

export type PublicSchool = {
  schoolCode: string
  name: string
  logoUrl: string | null
  status: string
}

export type PortalDashboardProfileCard =
  | {
      role: "teacher"
      displayName: string
      photoUrl: string | null
      staffNumber: string
      designation: string
      departmentName: string | null
      workEmail: string
      workPhone: string | null
    }
  | {
      role: "student"
      displayName: string
      photoUrl: string | null
      studentNumber: string
      admissionNumber: string | null
      rollNumber: string | null
      classLabel: string | null
      sectionLabel: string | null
      academicYearName: string
      loginUsername: string
      guardians: Array<{ label: string; name: string }>
    }
  | {
      role: "parent"
      parentDisplayName: string
      loginUsername: string
      child: {
        displayName: string
        photoUrl: string | null
        studentNumber: string
        admissionNumber: string | null
        rollNumber: string | null
        classLabel: string | null
        sectionLabel: string | null
        academicYearName: string
      }
    }

export type PortalCalendarEntry = {
  id: string
  kind: "holiday" | "event"
  title: string
  description: string | null
  startDate: string
  endDate: string
  startTime: string | null
  endTime: string | null
  allDay: boolean
}

export type PortalDashboardPayload = {
  today: string
  greetingName: string
  contextSubtitle: string
  selectedChild: {
    studentId: string
    displayName: string
    classLabel: string | null
    sectionLabel: string | null
  } | null
  profileCard: PortalDashboardProfileCard
  todayHoliday: PortalCalendarEntry | null
  todayEvents: PortalCalendarEntry[]
  todayClassCount: number
  weekRange: string | null
  upcomingCalendar: PortalCalendarEntry[]
}

export type PortalPeriodOption = {
  id: string
  periodNumber: number | null
  label: string
  startTime: string
  endTime: string
  sortOrder: number
  periodType: "teaching" | "short_break" | "lunch"
  status: "active" | "suspended" | "archived"
}

export type PortalTimetableCard = {
  entryId: string
  subjectName: string
  subjectCode: string
  teacherName: string
  classLabel: string
  roomName: string | null
  startTime: string
  endTime: string
  suspended: boolean
  suspensionReason?: string | null
}

export type PortalTimetableDay = {
  date: string
  weekday: string
  isToday: boolean
  holiday: { title: string; description: string | null } | null
  slots: Array<{
    periodId: string
    kind: string
    cards: PortalTimetableCard[]
  }>
}

export type PortalTimetableWeek = {
  from: string
  to: string
  contextLabel: string | null
  view?: PortalRole
  academicYear?: { id: string; name: string; startDate?: string; endDate?: string }
  periods: PortalPeriodOption[]
  days: PortalTimetableDay[]
}

export type PortalProfilePayload =
  | {
      role: "teacher"
      displayName: string
      loginUsername: string
      staffNumber: string
      designation: string
      departmentName: string | null
      workEmail: string
      workPhone: string | null
      qualification: string | null
      specialization: string | null
      photoUrl: string | null
    }
  | {
      role: "student"
      displayName: string
      loginUsername: string
      studentNumber: string
      admissionNumber: string | null
      rollNumber: string | null
      classLabel: string | null
      sectionLabel: string | null
      dateOfBirth: string
      gender: string | null
      photoUrl: string | null
      academicYearName: string
    }
  | {
      role: "parent"
      parentDisplayName: string
      loginUsername: string
      child: {
        studentId: string
        displayName: string
        studentNumber: string
        admissionNumber: string | null
        rollNumber: string | null
        classLabel: string | null
        sectionLabel: string | null
        dateOfBirth: string
        gender: string | null
        photoUrl: string | null
        academicYearName: string
      }
    }