export type TimetableView = "section" | "teacher"

export type TimetableOptions = {
  timezone: string
  academicYearId: string | null
  academicYears: Array<{ id: string; name: string; status: string; startDate: string; endDate: string }>
  grades: Array<{ id: string; name: string; code: string }>
  sections: Array<{ id: string; gradeId: string; name: string; code: string }>
  subjects: Array<{ id: string; name: string; code: string; classification: string }>
  teachers: Array<{
    id: string
    displayName: string
    subjects: Array<{ subjectId: string; gradeId: string | null; sectionId: string | null }>
  }>
  rooms: Array<{ id: string; name: string; code: string; capacity: number | null; roomType: string | null; status: string }>
  periods: PeriodOption[]
  workingDays: Array<{ dayOfWeek: number; isWorking: boolean }>
  bellSchedule: BellSchedule | null
}

export type PeriodOption = {
  id: string
  periodNumber: number | null
  label: string
  startTime: string
  endTime: string
  sortOrder: number
  periodType: "teaching" | "short_break" | "lunch"
  status: "active" | "suspended" | "archived"
}

export type BellSchedule = {
  schoolStartTime: string
  teachingDurationMinutes: number
  shortBreakMinutes: number
  lunchMinutes: number
  teachingPeriodCount: number
  lunchAfterPeriod: number
  shortBreakAfterPeriods: number[]
  timezone: string
}

export type TimetableCard = {
  entryId: string
  revision: number
  subjectName: string
  subjectCode: string
  teacherName: string
  teacherId: string
  classLabel: string
  gradeName: string
  sectionName: string
  sectionId: string
  gradeId: string
  subjectId: string
  roomId: string
  roomName: string
  startTime: string
  endTime: string
  notes: string | null
  suspended: boolean
  suspensionReason: string | null
  suspensionDescription: string | null
  schedule: "date" | "weekly"
  originDate: string
  effectiveFrom: string | null
  effectiveUntil: string | null
}

export type EffectiveDay = {
  date: string
  dayOfWeek: number
  weekday: string
  isToday: boolean
  isWorking: boolean
  holiday: { title: string; description: string | null } | null
  slots: Array<{ periodId: string; kind: string; cards: TimetableCard[] }>
}

export type EffectiveTimetable = {
  timezone: string
  needsSelection: boolean
  from: string
  to: string
  academicYear: { id: string; name: string; startDate: string; endDate: string }
  periods: PeriodOption[]
  workingDays: number[]
  days: EffectiveDay[]
}

export const SUSPEND_REASONS = [
  { value: "teacher_unavailable", label: "Teacher unavailable" },
  { value: "classroom_unavailable", label: "Classroom unavailable" },
  { value: "school_event", label: "School event" },
  { value: "examination", label: "Examination" },
  { value: "administrative", label: "Administrative decision" },
  { value: "other", label: "Other" },
] as const

export function reasonLabel(value: string | null): string {
  return SUSPEND_REASONS.find((reason) => reason.value === value)?.label ?? "Suspended"
}
