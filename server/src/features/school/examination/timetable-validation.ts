import { ApiError } from "../../platform/errors"

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

export type TimetableScheduleSnapshotRow = {
  subjectId: string
  subjectName: string
  subjectCode: string | null
  examDate: string | null
  examStartTime: string | null
  examEndTime: string | null
  durationMinutes: number | null
  roomName: string | null
  scheduleInstructions: string | null
}

export type TimetableScheduleRow = {
  subjectId: string
  subjectName: string
  examDate: string | null
  examStartTime: string | null
  examEndTime: string | null
  roomName: string | null
  scheduleInstructions: string | null
}

export type TimetableValidationIssue = {
  code: string
  message: string
  subjectId?: string
}

export function parseClock(value: string): number {
  const match = TIME_RE.exec(value.trim())
  if (!match) {
    throw new ApiError(400, "VALIDATION_ERROR", `Invalid time "${value}". Use HH:mm (24-hour).`)
  }
  return Number(match[1]) * 60 + Number(match[2])
}

export function durationMinutes(start: string, end: string): number {
  const startMinutes = parseClock(start)
  const endMinutes = parseClock(end)
  return endMinutes - startMinutes
}

export function computeDurationLabel(start: string | null, end: string | null): string | null {
  if (!start || !end) {
    return null
  }
  const minutes = durationMinutes(start, end)
  if (minutes <= 0) {
    return null
  }
  const hours = Math.floor(minutes / 60)
  const rem = minutes % 60
  if (hours > 0 && rem > 0) {
    return `${hours}h ${rem}m`
  }
  if (hours > 0) {
    return `${hours}h`
  }
  return `${rem}m`
}

function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd
}

export function validateTimetableSchedule(
  rows: TimetableScheduleRow[],
  options: {
    academicYearStart: string
    academicYearEnd: string
    requireCompleteForPublish: boolean
  },
): { errors: TimetableValidationIssue[]; warnings: TimetableValidationIssue[] } {
  const errors: TimetableValidationIssue[] = []
  const warnings: TimetableValidationIssue[] = []
  const seenSubject = new Set<string>()

  for (const row of rows) {
    if (seenSubject.has(row.subjectId)) {
      errors.push({
        code: "DUPLICATE_SUBJECT",
        message: `${row.subjectName} appears more than once in this timetable.`,
        subjectId: row.subjectId,
      })
    }
    seenSubject.add(row.subjectId)

    const hasAnySchedule = row.examDate || row.examStartTime || row.examEndTime
    if (!hasAnySchedule) {
      if (options.requireCompleteForPublish) {
        errors.push({
          code: "INCOMPLETE_ROW",
          message: `${row.subjectName} needs a date, start time, and end time before publishing.`,
          subjectId: row.subjectId,
        })
      }
      continue
    }

    if (!row.examDate || !row.examStartTime || !row.examEndTime) {
      errors.push({
        code: "INCOMPLETE_ROW",
        message: `${row.subjectName} must include date, start time, and end time together.`,
        subjectId: row.subjectId,
      })
      continue
    }

    if (row.examDate < options.academicYearStart || row.examDate > options.academicYearEnd) {
      warnings.push({
        code: "DATE_OUTSIDE_YEAR",
        message: `${row.subjectName} is scheduled on ${row.examDate}, which is outside the academic year (${options.academicYearStart} – ${options.academicYearEnd}).`,
        subjectId: row.subjectId,
      })
    }

    try {
      if (durationMinutes(row.examStartTime, row.examEndTime) <= 0) {
        errors.push({
          code: "INVALID_TIME_RANGE",
          message: `${row.subjectName}: end time must be after start time.`,
          subjectId: row.subjectId,
        })
      }
    } catch {
      errors.push({
        code: "INVALID_TIME",
        message: `${row.subjectName}: use valid HH:mm times.`,
        subjectId: row.subjectId,
      })
    }
  }

  const scheduled = rows.filter((row) => row.examDate && row.examStartTime && row.examEndTime)
  for (let i = 0; i < scheduled.length; i += 1) {
    const a = scheduled[i]!
    const aStart = parseClock(a.examStartTime!)
    const aEnd = parseClock(a.examEndTime!)
    for (let j = i + 1; j < scheduled.length; j += 1) {
      const b = scheduled[j]!
      if (a.examDate !== b.examDate) {
        continue
      }
      const bStart = parseClock(b.examStartTime!)
      const bEnd = parseClock(b.examEndTime!)
      if (intervalsOverlap(aStart, aEnd, bStart, bEnd)) {
        warnings.push({
          code: "TIME_OVERLAP",
          message: `${a.subjectName} and ${b.subjectName} overlap on ${a.examDate} (${a.examStartTime}–${a.examEndTime} vs ${b.examStartTime}–${b.examEndTime}).`,
          subjectId: a.subjectId,
        })
      }
    }
  }

  if (options.requireCompleteForPublish && scheduled.length === 0) {
    errors.push({
      code: "EMPTY_TIMETABLE",
      message: "Add at least one scheduled subject before publishing.",
    })
  }

  return { errors, warnings }
}

export type TimetableSortable = {
  examDate: string | null
  examStartTime: string | null
  subjectName?: string
}

function sortableDateKey(examDate: string | null): string {
  const value = examDate?.trim()
  if (!value) {
    return "9999-12-31"
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value
  }
  const dmy = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (dmy) {
    return `${dmy[3]}-${dmy[2]!.padStart(2, "0")}-${dmy[1]!.padStart(2, "0")}`
  }
  return value
}

function sortableTimeKey(examStartTime: string | null): string {
  const value = examStartTime?.trim()
  if (!value) {
    return "99:99:99"
  }
  const withSeconds = value.match(/^(\d{1,2}):(\d{2}):(\d{2})$/)
  if (withSeconds) {
    return `${withSeconds[1]!.padStart(2, "0")}:${withSeconds[2]}:${withSeconds[3]}`
  }
  const hoursMinutes = value.match(/^(\d{1,2}):(\d{2})$/)
  if (hoursMinutes) {
    return `${hoursMinutes[1]!.padStart(2, "0")}:${hoursMinutes[2]}:00`
  }
  return value
}

export function compareTimetableSchedule(a: TimetableSortable, b: TimetableSortable): number {
  const byDate = sortableDateKey(a.examDate).localeCompare(sortableDateKey(b.examDate))
  if (byDate !== 0) {
    return byDate
  }
  const byTime = sortableTimeKey(a.examStartTime).localeCompare(sortableTimeKey(b.examStartTime))
  if (byTime !== 0) {
    return byTime
  }
  return (a.subjectName ?? "").localeCompare(b.subjectName ?? "", undefined, { sensitivity: "base" })
}

export function sortTimetableScheduleRows<T extends TimetableSortable>(rows: T[]): T[] {
  return [...rows].sort(compareTimetableSchedule)
}