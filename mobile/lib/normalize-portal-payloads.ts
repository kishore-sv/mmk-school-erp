import type { PortalExamReportCard, PortalExamResultsList } from "../types/exams"
import type {
  PortalCalendarEntry,
  PortalDashboardPayload,
  PortalTimetableWeek,
} from "../types/portal"
import type {
  ClassTeacherRegisterResponse,
  ClassTeacherSectionsResponse,
  PortalAttendanceMonth,
} from "../types/attendance"
import { asArray } from "./safe-collections"

const EMPTY_ATTENDANCE_YEAR_SUMMARY: PortalAttendanceMonth["yearSummary"] = {
  from: "",
  to: "",
  academicYearName: "",
  present: 0,
  absent: 0,
  totalClasses: 0,
  percent: 0,
}

const EMPTY_ATTENDANCE_SUMMARY: PortalAttendanceMonth["summary"] = {
  present: 0,
  absent: 0,
  late: 0,
  half_day: 0,
  leave: 0,
  excused: 0,
  unmarked: 0,
  holiday: 0,
  nonWorking: 0,
}

export function normalizePortalTimetableWeek(payload: PortalTimetableWeek): PortalTimetableWeek {
  return {
    ...payload,
    periods: asArray(payload.periods),
    days: asArray(payload.days).map((day) => ({
      ...day,
      slots: asArray(day.slots).map((slot) => ({
        ...slot,
        cards: asArray(slot.cards),
      })),
    })),
  }
}

export function normalizePortalAttendanceMonth(payload: PortalAttendanceMonth): PortalAttendanceMonth {
  return {
    ...payload,
    days: asArray(payload.days),
    summary: payload.summary ?? EMPTY_ATTENDANCE_SUMMARY,
    yearSummary: payload.yearSummary ?? EMPTY_ATTENDANCE_YEAR_SUMMARY,
  }
}

export function normalizePortalDashboard(payload: PortalDashboardPayload): PortalDashboardPayload {
  return {
    ...payload,
    todayEvents: asArray(payload.todayEvents),
    upcomingCalendar: asArray(payload.upcomingCalendar),
    todayClassCount: payload.todayClassCount ?? 0,
  }
}

export function normalizeCalendarMonth(payload: { entries: PortalCalendarEntry[] }) {
  return { entries: asArray(payload.entries) }
}

export function normalizeClassTeacherSections(payload: ClassTeacherSectionsResponse): ClassTeacherSectionsResponse {
  return {
    ...payload,
    sections: asArray(payload.sections),
  }
}

export function normalizeClassTeacherRegister(payload: ClassTeacherRegisterResponse): ClassTeacherRegisterResponse {
  return {
    ...payload,
    students: asArray(payload.students),
  }
}

export function normalizeListItems<T, P extends { items: T[] }>(payload: P): P {
  return { ...payload, items: asArray(payload.items) }
}

export function normalizePortalExamResultsList(payload: PortalExamResultsList): PortalExamResultsList {
  return normalizeListItems(payload)
}

export function normalizePortalExamReportCard(payload: PortalExamReportCard): PortalExamReportCard {
  return {
    ...payload,
    student: {
      ...payload.student,
      subjects: asArray(payload.student?.subjects),
    },
  }
}