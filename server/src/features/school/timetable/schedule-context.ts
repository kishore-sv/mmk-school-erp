import { and, asc, eq, isNull } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  grades,
  schoolRooms,
  schoolWorkingDays,
  sections,
  staffProfiles,
  subjects,
  timetableEntries,
  timetableOverrides,
  timetablePeriodClosures,
  timetablePeriods,
} from "../../../db/schema"
import {
  dayOfWeek,
  eachDate,
  rangesOverlap,
  timesOverlap,
  weekdayName,
} from "../../../lib/school-dates"
import { formatTime12h } from "../../../lib/time-12h"
import { listHolidayDays, type HolidayDay } from "../calendar/holiday-query"

export type ScheduleEntry = {
  id: string
  revision: number
  academicYearId: string
  sectionId: string
  gradeId: string
  subjectId: string
  teacherId: string
  roomId: string
  periodId: string
  dayOfWeek: number
  notes: string | null
  effectiveFrom: string | null
  effectiveUntil: string | null
  subjectName: string
  subjectCode: string
  teacherName: string
  gradeName: string
  sectionName: string
  roomName: string
  periodLabel: string
  periodStart: string
  periodEnd: string
  periodType: "teaching" | "short_break" | "lunch"
  periodStatus: "active" | "suspended" | "archived"
}

export type ScheduleOverride = {
  id: string
  entryId: string
  occurrenceDate: string
  kind: "suspend" | "relocate"
  reason: string | null
  description: string | null
  scope: string
  targetDate: string | null
  targetPeriodId: string | null
}

export type PeriodClosure = {
  periodId: string
  occurrenceDate: string
  sectionId: string | null
  reason: string | null
  description: string | null
}

export type PeriodInfo = {
  id: string
  periodNumber: number | null
  label: string
  startTime: string
  endTime: string
  sortOrder: number
  periodType: "teaching" | "short_break" | "lunch"
  status: "active" | "suspended" | "archived"
}

export type ScheduleContext = {
  academicYearId: string
  yearStart: string
  yearEnd: string
  periods: PeriodInfo[]
  entries: ScheduleEntry[]
  overrides: ScheduleOverride[]
  closures: PeriodClosure[]
  workingDays: number[]
  holidays: HolidayDay[]
}

export type Placement = {
  entry: ScheduleEntry
  date: string
  periodId: string
  originDate: string
  suspended: boolean
  suspensionReason: string | null
  suspensionDescription: string | null
}

export type ConflictHit = {
  type: "section" | "teacher" | "room" | "holiday" | "period" | "working_day"
  message: string
  date?: string
  entryId?: string
  teacherId?: string
  sectionId?: string
  roomId?: string
  periodId?: string
  timeStart?: string
  timeEnd?: string
}

export function isRecurringEntry(entry: Pick<ScheduleEntry, "effectiveFrom" | "effectiveUntil">): boolean {
  return !(entry.effectiveFrom && entry.effectiveUntil && entry.effectiveFrom === entry.effectiveUntil)
}

/** True when this placement is the recurring pattern slot (not a one-off override display). */
export function isPatternPlacement(placement: Placement): boolean {
  if (!isRecurringEntry(placement.entry)) {
    return false
  }
  return placement.originDate === placement.date && placement.periodId === placement.entry.periodId
}

function inEffect(entry: ScheduleEntry, date: string, ctx: ScheduleContext): boolean {
  const from = entry.effectiveFrom ?? ctx.yearStart
  const until = entry.effectiveUntil ?? ctx.yearEnd
  return date >= from && date <= until
}

function closureFor(ctx: ScheduleContext, periodId: string, date: string, sectionId: string): PeriodClosure | undefined {
  return ctx.closures.find(
    (row) =>
      row.periodId === periodId &&
      row.occurrenceDate === date &&
      (row.sectionId === null || row.sectionId === sectionId),
  )
}

export function resolvePlacement(ctx: ScheduleContext, entry: ScheduleEntry, date: string): Placement | null {
  const overrides = ctx.overrides.filter((row) => row.entryId === entry.id)
  const relocateHere = overrides.find((row) => row.kind === "relocate" && row.targetDate === date)
  if (relocateHere?.targetPeriodId) {
    if (!inEffect(entry, relocateHere.occurrenceDate, ctx)) {
      return null
    }
    if (dayOfWeek(relocateHere.occurrenceDate) !== entry.dayOfWeek) {
      return null
    }
    const suspend = overrides.find(
      (row) => row.kind === "suspend" && row.occurrenceDate === relocateHere.occurrenceDate,
    )
    return {
      entry,
      date,
      periodId: relocateHere.targetPeriodId,
      originDate: relocateHere.occurrenceDate,
      suspended: Boolean(suspend),
      suspensionReason: suspend?.reason ?? null,
      suspensionDescription: suspend?.description ?? null,
    }
  }

  if (!inEffect(entry, date, ctx) || dayOfWeek(date) !== entry.dayOfWeek) {
    return null
  }
  if (overrides.some((row) => row.kind === "relocate" && row.occurrenceDate === date)) {
    return null
  }
  const suspend = overrides.find((row) => row.kind === "suspend" && row.occurrenceDate === date)
  return {
    entry,
    date,
    periodId: entry.periodId,
    originDate: date,
    suspended: Boolean(suspend),
    suspensionReason: suspend?.reason ?? null,
    suspensionDescription: suspend?.description ?? null,
  }
}

export function placementsOnDate(ctx: ScheduleContext, date: string, entries = ctx.entries): Placement[] {
  const found: Placement[] = []
  for (const entry of entries) {
    const placement = resolvePlacement(ctx, entry, date)
    if (placement) {
      found.push(placement)
    }
  }
  return found
}

export function classLabel(gradeName: string, sectionName: string): string {
  const grade = /^class\b/i.test(gradeName) ? gradeName : `Class ${gradeName}`
  const section = /^section\b/i.test(sectionName) ? sectionName : `Section ${sectionName}`
  return `${grade} - ${section}`
}

function periodById(ctx: ScheduleContext, id: string): PeriodInfo | undefined {
  return ctx.periods.find((period) => period.id === id)
}

export function describePlacement(placement: Placement, ctx: ScheduleContext): string {
  const period = periodById(ctx, placement.periodId)
  const when = `${weekdayName(dayOfWeek(placement.date))} ${placement.date}`
  return `${placement.entry.subjectName} for ${classLabel(placement.entry.gradeName, placement.entry.sectionName)} with ${placement.entry.teacherName} in ${placement.entry.roomName} (${period?.label ?? "period"}, ${when})`
}

export function findConflicts(
  ctx: ScheduleContext,
  proposal: {
    ignoreEntryId?: string
    sectionId: string
    teacherId: string
    roomId: string
    periodId: string
    dates: string[]
  },
): ConflictHit[] {
  const period = periodById(ctx, proposal.periodId)
  if (!period || period.periodType !== "teaching" || period.status === "archived") {
    return [{ type: "period", message: "Choose an active teaching period." }]
  }
  if (period.status === "suspended") {
    return [{ type: "period", message: `${period.label} is suspended and cannot take a class.` }]
  }

  const hits: ConflictHit[] = []
  const seen = new Set<string>()
  const push = (hit: ConflictHit) => {
    const key = `${hit.type}:${hit.message}`
    if (!seen.has(key)) {
      seen.add(key)
      hits.push(hit)
    }
  }

  for (const date of proposal.dates) {
    const holiday = ctx.holidays.find((row) => row.date === date)
    if (holiday) {
      push({
        type: "holiday",
        message: `${date} is a holiday (${holiday.title}). Schedule the class on a working day.`,
      })
      continue
    }
    if (!ctx.workingDays.includes(dayOfWeek(date))) {
      push({
        type: "working_day",
        message: `${weekdayName(dayOfWeek(date))} is not a working day.`,
      })
      continue
    }
    const closure = closureFor(ctx, proposal.periodId, date, proposal.sectionId)
    if (closure) {
      push({
        type: "period",
        message: `${period.label} is suspended on ${date}${closure.sectionId ? " for this section" : " for the school"}.`,
      })
      continue
    }
    for (const placement of placementsOnDate(ctx, date)) {
      if (placement.entry.id === proposal.ignoreEntryId) {
        continue
      }
      if (placement.suspended) {
        continue
      }
      const other = periodById(ctx, placement.periodId)
      if (!other || !timesOverlap(period.startTime, period.endTime, other.startTime, other.endTime)) {
        continue
      }
      const label = describePlacement(placement, ctx)
      const base = {
        date,
        entryId: placement.entry.id,
        periodId: placement.periodId,
        timeStart: other.startTime,
        timeEnd: other.endTime,
      }
      if (placement.entry.sectionId === proposal.sectionId) {
        push({
          type: "section",
          sectionId: proposal.sectionId,
          message: `This section already has ${label}.`,
          ...base,
        })
      }
      if (placement.entry.teacherId === proposal.teacherId) {
        push({
          type: "teacher",
          teacherId: proposal.teacherId,
          message: `${placement.entry.teacherName} is already assigned to ${classLabel(placement.entry.gradeName, placement.entry.sectionName)} during this time.`,
          ...base,
        })
      }
      if (placement.entry.roomId === proposal.roomId) {
        push({
          type: "room",
          roomId: proposal.roomId,
          message: `${placement.entry.roomName} is already allocated to another class during this time.`,
          ...base,
        })
      }
    }
  }
  return hits
}

export function patternDates(ctx: ScheduleContext, day: number, from: string | null, until: string | null): string[] {
  const start = from ?? ctx.yearStart
  const end = until ?? ctx.yearEnd
  return eachDate(start, end).filter((date) => dayOfWeek(date) === day)
}

export async function loadScheduleContext(schoolId: string, academicYearId: string): Promise<ScheduleContext> {
  const db = getDb()
  const [year] = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year) {
    throw new Error("MISSING_YEAR")
  }

  const periodRows = await db
    .select()
    .from(timetablePeriods)
    .where(and(eq(timetablePeriods.schoolId, schoolId), eq(timetablePeriods.academicYearId, academicYearId)))
    .orderBy(asc(timetablePeriods.sortOrder))

  const entryRows = await db
    .select({
      entry: timetableEntries,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherName: staffProfiles.displayName,
      gradeId: sections.gradeId,
      gradeName: grades.name,
      sectionName: sections.name,
      roomName: schoolRooms.name,
      periodLabel: timetablePeriods.label,
      periodStart: timetablePeriods.startTime,
      periodEnd: timetablePeriods.endTime,
      periodType: timetablePeriods.periodType,
      periodStatus: timetablePeriods.status,
    })
    .from(timetableEntries)
    .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
    .innerJoin(staffProfiles, eq(staffProfiles.id, timetableEntries.teacherId))
    .innerJoin(sections, eq(sections.id, timetableEntries.sectionId))
    .innerJoin(grades, eq(grades.id, sections.gradeId))
    .innerJoin(schoolRooms, eq(schoolRooms.id, timetableEntries.roomId))
    .innerJoin(timetablePeriods, eq(timetablePeriods.id, timetableEntries.periodId))
    .where(
      and(
        eq(timetableEntries.schoolId, schoolId),
        eq(timetableEntries.academicYearId, academicYearId),
        eq(timetableEntries.status, "active"),
      ),
    )

  const entryIds = entryRows.map((row) => row.entry.id)
  const overrideRows =
    entryIds.length === 0
      ? []
      : await db
          .select()
          .from(timetableOverrides)
          .where(and(eq(timetableOverrides.schoolId, schoolId), isNull(timetableOverrides.supersededAt)))

  const closureRows = await db
    .select()
    .from(timetablePeriodClosures)
    .where(
      and(
        eq(timetablePeriodClosures.schoolId, schoolId),
        eq(timetablePeriodClosures.academicYearId, academicYearId),
        isNull(timetablePeriodClosures.restoredAt),
      ),
    )

  const working = await db
    .select()
    .from(schoolWorkingDays)
    .where(eq(schoolWorkingDays.schoolId, schoolId))

  const holidays = await listHolidayDays(schoolId, year.startDate, year.endDate)
  const entryIdSet = new Set(entryIds)

  return {
    academicYearId,
    yearStart: year.startDate,
    yearEnd: year.endDate,
    periods: periodRows.map((row) => ({
      id: row.id,
      periodNumber: row.periodNumber,
      label: row.label,
      startTime: row.startTime,
      endTime: row.endTime,
      sortOrder: row.sortOrder,
      periodType: row.periodType,
      status: row.status,
    })),
    entries: entryRows.map((row) => ({
      id: row.entry.id,
      revision: row.entry.revision,
      academicYearId: row.entry.academicYearId,
      sectionId: row.entry.sectionId,
      gradeId: row.gradeId,
      subjectId: row.entry.subjectId,
      teacherId: row.entry.teacherId,
      roomId: row.entry.roomId,
      periodId: row.entry.periodId,
      dayOfWeek: row.entry.dayOfWeek,
      notes: row.entry.notes,
      effectiveFrom: row.entry.effectiveFrom,
      effectiveUntil: row.entry.effectiveUntil,
      subjectName: row.subjectName,
      subjectCode: row.subjectCode,
      teacherName: row.teacherName,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      roomName: row.roomName,
      periodLabel: row.periodLabel,
      periodStart: row.periodStart,
      periodEnd: row.periodEnd,
      periodType: row.periodType,
      periodStatus: row.periodStatus,
    })),
    overrides: overrideRows
      .filter((row) => entryIdSet.has(row.entryId))
      .map((row) => ({
        id: row.id,
        entryId: row.entryId,
        occurrenceDate: row.occurrenceDate,
        kind: row.kind,
        reason: row.reason,
        description: row.description,
        scope: row.scope,
        targetDate: row.targetDate,
        targetPeriodId: row.targetPeriodId,
      })),
    closures: closureRows.map((row) => ({
      periodId: row.periodId,
      occurrenceDate: row.occurrenceDate,
      sectionId: row.sectionId,
      reason: row.reason,
      description: row.description,
    })),
    workingDays:
      working.length > 0
        ? working.filter((row) => row.isWorking).map((row) => row.dayOfWeek)
        : [1, 2, 3, 4, 5],
    holidays,
  }
}

export function publicPeriod(period: PeriodInfo) {
  return {
    ...period,
    startTime: formatTime12h(period.startTime),
    endTime: formatTime12h(period.endTime),
  }
}

export function weeklySeriesConflicts(
  ctx: ScheduleContext,
  proposal: {
    ignoreEntryId?: string
    sectionId: string
    teacherId: string
    roomId: string
    periodId: string
    dayOfWeek: number
    effectiveFrom: string | null
    effectiveUntil: string | null
  },
): ConflictHit[] {
  if (!ctx.workingDays.includes(proposal.dayOfWeek)) {
    return [
      {
        type: "working_day",
        message: `${weekdayName(proposal.dayOfWeek)} is not a working day. Change working days before scheduling it.`,
      },
    ]
  }
  const dates = patternDates(ctx, proposal.dayOfWeek, proposal.effectiveFrom, proposal.effectiveUntil).filter(
    (date) => !ctx.holidays.some((holiday) => holiday.date === date),
  )
  return findConflicts(ctx, { ...proposal, dates }).filter((hit) => hit.type !== "holiday")
}

export function rangesOverlapEntries(
  ctx: ScheduleContext,
  aFrom: string | null,
  aUntil: string | null,
  bFrom: string | null,
  bUntil: string | null,
): boolean {
  return rangesOverlap(aFrom ?? ctx.yearStart, aUntil, bFrom ?? ctx.yearStart, bUntil, ctx.yearStart, ctx.yearEnd)
}
