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
  source?: "custom" | "default_indian"
  defaultKey?: string | null
  scope?: string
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
  view?: "teacher" | "student" | "parent"
  academicYear?: { id: string; name: string; startDate?: string; endDate?: string }
  periods: PortalPeriodOption[]
  days: PortalTimetableDay[]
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

export type PortalTransportRouteListItem = {
  id: string
  routeCode: string
  routeName: string
  driverName: string | null
  vehicleRegistration: string | null
  vehicleType: string | null
  stopCount: number
  scheduleSummary: string
}

export type PortalTransportAssignmentResponse = {
  academicYear: { id: string; name: string }
  assignment: {
    id: string
    route: PortalTransportRouteDetail
    pickupStop: {
      stopName: string
      arrivalTime: string
      arrivalTimeDisplay: string
      landmark: string | null
    } | null
    dropStop: {
      stopName: string
      arrivalTime: string
      arrivalTimeDisplay: string
      landmark: string | null
    } | null
    remarks: string | null
    assignedAt: string
  } | null
}

export type PortalTransportRouteDetail = {
  id: string
  routeCode: string
  routeName: string
  description: string | null
  driverName: string | null
  driverMobile: string | null
  vehicle: {
    registrationNumber: string
    vehicleName: string | null
    vehicleType: string
    seatingCapacity: number
  } | null
  schedules: {
    scheduleType: "morning_pickup" | "afternoon_drop"
    stops: {
      sequence: number
      stopName: string
      arrivalTime: string
      arrivalTimeDisplay: string
      landmark: string | null
    }[]
  }[]
  scheduleSummary: string
  stopCount: number
}