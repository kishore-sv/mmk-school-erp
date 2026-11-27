import { and, asc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  grades,
  schoolRooms,
  schoolWorkingDays,
  sections,
  staffProfiles,
  subjects,
  teacherSubjectAssignments,
  timetableBellBreaks,
  timetableBellSettings,
  timetablePeriods,
} from "../../../db/schema"
import {
  addDays,
  dayOfWeek,
  eachDate,
  fromMinutes,
  SCHOOL_TIMEZONE,
  timesOverlap,
  toMinutes,
  todayInSchoolTimezone,
  weekdayName,
} from "../../../lib/school-dates"
import { formatTime12h } from "../../../lib/time-12h"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { BellPreviewInput, EntryWriteInput, MoveInput, SuspendEntryInput } from "./timetable.schemas"
import {
  classLabel,
  findConflicts,
  loadScheduleContext,
  placementsOnDate,
  publicPeriod,
  weeklySeriesConflicts,
  type ConflictHit,
  type PeriodInfo,
  type Placement,
  type ScheduleContext,
  type ScheduleEntry,
} from "./schedule-context"

export { isPatternPlacement, isRecurringEntry } from "./schedule-context"

export type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

export function throwConflicts(hits: ConflictHit[]): void {
  if (hits.length === 0) {
    return
  }
  throw new ApiError(
    409,
    "TIMETABLE_CONFLICT",
    hits[0]!.message,
    hits.map((hit) => ({
      path: hit.type,
      message: hit.message,
      date: hit.date,
      entryId: hit.entryId,
      teacherId: hit.teacherId,
      sectionId: hit.sectionId,
      roomId: hit.roomId,
      periodId: hit.periodId,
      timeStart: hit.timeStart,
      timeEnd: hit.timeEnd,
    })),
  )
}

export async function requireYear(schoolId: string, academicYearId: string) {
  const [year] = await getDb()
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found for this school.")
  }
  return year
}

export async function contextFor(schoolId: string, academicYearId: string) {
  try {
    return await loadScheduleContext(schoolId, academicYearId)
  } catch (error) {
    if (error instanceof Error && error.message === "MISSING_YEAR") {
      throw new ApiError(404, "NOT_FOUND", "The academic year was not found for this school.")
    }
    throw error
  }
}

export function periodOrThrow(ctx: ScheduleContext, periodId: string): PeriodInfo {
  const period = ctx.periods.find((row) => row.id === periodId && row.status !== "archived")
  if (!period) {
    throw new ApiError(404, "NOT_FOUND", "The period was not found.")
  }
  return period
}

export async function assertSchedulingRefs(
  schoolId: string,
  input: {
    academicYearId: string
    sectionId: string
    subjectId: string
    teacherId: string
    roomId: string
    periodId: string
  },
) {
  const db = getDb()
  const [section] = await db
    .select()
    .from(sections)
    .where(and(eq(sections.schoolId, schoolId), eq(sections.id, input.sectionId)))
    .limit(1)
  if (!section || section.academicYearId !== input.academicYearId || section.status === "archived") {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose a section in this academic year.")
  }
  const [subject] = await db
    .select()
    .from(subjects)
    .where(and(eq(subjects.schoolId, schoolId), eq(subjects.id, input.subjectId)))
    .limit(1)
  if (!subject || subject.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose an active subject from this school.")
  }
  const [teacher] = await db
    .select()
    .from(staffProfiles)
    .where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.id, input.teacherId)))
    .limit(1)
  if (!teacher || teacher.status !== "active" || teacher.employmentStatus !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose an active teacher from this school.")
  }
  const assignments = await db
    .select()
    .from(teacherSubjectAssignments)
    .where(
      and(
        eq(teacherSubjectAssignments.schoolId, schoolId),
        eq(teacherSubjectAssignments.staffId, input.teacherId),
        eq(teacherSubjectAssignments.academicYearId, input.academicYearId),
        eq(teacherSubjectAssignments.subjectId, input.subjectId),
        eq(teacherSubjectAssignments.status, "active"),
      ),
    )
  const eligible = assignments.some(
    (row) =>
      (row.gradeId === null || row.gradeId === section.gradeId) &&
      (row.sectionId === null || row.sectionId === section.id),
  )
  if (!eligible) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "This teacher is not assigned to teach that subject for this class.",
    )
  }
  const [room] = await db
    .select()
    .from(schoolRooms)
    .where(and(eq(schoolRooms.schoolId, schoolId), eq(schoolRooms.id, input.roomId)))
    .limit(1)
  if (!room || room.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose an active classroom.")
  }
  return { section, subject, teacher, room }
}

export function resolveSchedule(input: EntryWriteInput, yearStart: string, yearEnd: string) {
  if (input.schedule === "date") {
    const date = input.date!
    if (date < yearStart || date > yearEnd) {
      throw new ApiError(400, "VALIDATION_ERROR", "The date must fall inside the academic year.")
    }
    return { dayOfWeek: dayOfWeek(date), effectiveFrom: date, effectiveUntil: date }
  }
  const from = input.effectiveFrom ?? null
  const until = input.effectiveUntil ?? null
  if ((from && from < yearStart) || (until && until > yearEnd)) {
    throw new ApiError(400, "VALIDATION_ERROR", "The schedule dates must fall inside the academic year.")
  }
  return { dayOfWeek: input.dayOfWeek!, effectiveFrom: from, effectiveUntil: until }
}

export function placementFor(
  ctx: ScheduleContext,
  entryId: string,
  date: string,
  periodId: string,
): Placement {
  const placement = placementsOnDate(ctx, date).find((row) => row.entry.id === entryId && row.periodId === periodId)
  if (!placement) {
    throw new ApiError(404, "NOT_FOUND", "That class is not on the timetable for this date and period.")
  }
  return placement
}


export async function timetableOptions(school: ResolvedSchool, academicYearId?: string) {
  const db = getDb()
  const years = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.schoolId, school.id))
    .orderBy(asc(academicYears.startDate))
  if (academicYearId) {
    await requireYear(school.id, academicYearId)
  }
  const yearId = academicYearId ?? years.find((year) => year.status === "active")?.id ?? years[0]?.id
  const gradeRows = await db
    .select()
    .from(grades)
    .where(and(eq(grades.schoolId, school.id), eq(grades.status, "active")))
    .orderBy(asc(grades.displayOrder), asc(grades.name))
  const sectionRows = yearId
    ? await db
        .select()
        .from(sections)
        .where(
          and(eq(sections.schoolId, school.id), eq(sections.academicYearId, yearId), eq(sections.status, "active")),
        )
        .orderBy(asc(sections.name))
    : []
  const subjectRows = await db
    .select()
    .from(subjects)
    .where(and(eq(subjects.schoolId, school.id), eq(subjects.status, "active")))
    .orderBy(asc(subjects.name))
  const teacherRows = await db
    .select({
      id: staffProfiles.id,
      displayName: staffProfiles.displayName,
    })
    .from(staffProfiles)
    .where(
      and(
        eq(staffProfiles.schoolId, school.id),
        eq(staffProfiles.status, "active"),
        eq(staffProfiles.employmentStatus, "active"),
      ),
    )
    .orderBy(asc(staffProfiles.displayName))
  const assignmentRows = yearId
    ? await db
        .select()
        .from(teacherSubjectAssignments)
        .where(
          and(
            eq(teacherSubjectAssignments.schoolId, school.id),
            eq(teacherSubjectAssignments.academicYearId, yearId),
            eq(teacherSubjectAssignments.status, "active"),
          ),
        )
    : []
  const roomRows = await db
    .select()
    .from(schoolRooms)
    .where(eq(schoolRooms.schoolId, school.id))
    .orderBy(asc(schoolRooms.name))
  const periodRows = yearId ? (await contextFor(school.id, yearId)).periods : []
  const working = await db.select().from(schoolWorkingDays).where(eq(schoolWorkingDays.schoolId, school.id))
  const bell = yearId ? await readBell(school.id, yearId) : null
  return {
    timezone: SCHOOL_TIMEZONE,
    academicYears: years.map((year) => ({
      id: year.id,
      name: year.name,
      status: year.status,
      startDate: year.startDate,
      endDate: year.endDate,
    })),
    academicYearId: yearId ?? null,
    grades: gradeRows.map((row) => ({ id: row.id, name: row.name, code: row.code })),
    sections: sectionRows.map((row) => ({
      id: row.id,
      gradeId: row.gradeId,
      name: row.name,
      code: row.code,
    })),
    subjects: subjectRows.map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      classification: row.classification,
    })),
    teachers: teacherRows.map((row) => ({
      id: row.id,
      displayName: row.displayName,
      subjects: assignmentRows
        .filter((assignment) => assignment.staffId === row.id)
        .map((assignment) => ({
          subjectId: assignment.subjectId,
          gradeId: assignment.gradeId,
          sectionId: assignment.sectionId,
        })),
    })),
    rooms: roomRows.map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      capacity: row.capacity,
      roomType: row.roomType,
      status: row.status,
    })),
    periods: periodRows.filter((row) => row.status !== "archived").map(publicPeriod),
    workingDays:
      working.length > 0
        ? working.map((row) => ({ dayOfWeek: row.dayOfWeek, isWorking: row.isWorking }))
        : [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, isWorking: dayOfWeek >= 1 && dayOfWeek <= 5 })),
    bellSchedule: bell,
  }
}

async function readBell(schoolId: string, academicYearId: string) {
  const db = getDb()
  const [settings] = await db
    .select()
    .from(timetableBellSettings)
    .where(and(eq(timetableBellSettings.schoolId, schoolId), eq(timetableBellSettings.academicYearId, academicYearId)))
    .limit(1)
  if (!settings) {
    return null
  }
  const breaks = await db
    .select()
    .from(timetableBellBreaks)
    .where(and(eq(timetableBellBreaks.schoolId, schoolId), eq(timetableBellBreaks.academicYearId, academicYearId)))
  return {
    schoolStartTime: formatTime12h(settings.schoolStartTime),
    teachingDurationMinutes: settings.teachingDurationMinutes,
    shortBreakMinutes: settings.shortBreakMinutes,
    lunchMinutes: settings.lunchMinutes,
    teachingPeriodCount: settings.teachingPeriodCount,
    lunchAfterPeriod: settings.lunchAfterPeriod,
    shortBreakAfterPeriods: breaks.map((row) => row.afterTeachingPeriod).sort((a, b) => a - b),
    timezone: settings.timezone,
  }
}

type GeneratedPeriod = {
  periodNumber: number | null
  label: string
  periodType: "teaching" | "short_break" | "lunch"
  startTime: string
  endTime: string
  sortOrder: number
}

export function generateBellPeriods(input: BellPreviewInput): GeneratedPeriod[] {
  let cursor = toMinutes(input.schoolStartTime)
  const rows: GeneratedPeriod[] = []
  let sort = 0
  for (let number = 1; number <= input.teachingPeriodCount; number += 1) {
    const end = cursor + input.teachingDurationMinutes
    if (end >= 24 * 60) {
      throw new ApiError(400, "VALIDATION_ERROR", "The bell schedule runs past the end of the day. Shorten periods or start earlier.")
    }
    rows.push({
      periodNumber: number,
      label: `Period ${number}`,
      periodType: "teaching",
      startTime: fromMinutes(cursor),
      endTime: fromMinutes(end),
      sortOrder: sort,
    })
    sort += 1
    cursor = end
    const lunchHere = number === input.lunchAfterPeriod && input.lunchMinutes > 0
    const shortHere = input.shortBreakAfterPeriods.includes(number) && input.shortBreakMinutes > 0 && !lunchHere
    const gap = lunchHere ? input.lunchMinutes : shortHere ? input.shortBreakMinutes : 0
    if (gap > 0) {
      const gapEnd = cursor + gap
      if (gapEnd >= 24 * 60) {
        throw new ApiError(400, "VALIDATION_ERROR", "The bell schedule runs past the end of the day.")
      }
      rows.push({
        periodNumber: null,
        label: lunchHere ? "Lunch" : "Short break",
        periodType: lunchHere ? "lunch" : "short_break",
        startTime: fromMinutes(cursor),
        endTime: fromMinutes(gapEnd),
        sortOrder: sort,
      })
      sort += 1
      cursor = gapEnd
    }
  }
  for (let index = 0; index < rows.length; index += 1) {
    for (let other = index + 1; other < rows.length; other += 1) {
      if (timesOverlap(rows[index]!.startTime, rows[index]!.endTime, rows[other]!.startTime, rows[other]!.endTime)) {
        throw new ApiError(400, "VALIDATION_ERROR", "Generated periods overlap. Adjust the durations.")
      }
    }
  }
  return rows
}

function describeBellChange(current: PeriodInfo[], proposed: GeneratedPeriod[]): string[] {
  const notes: string[] = []
  const currentTeaching = current.filter((row) => row.periodType === "teaching" && row.status !== "archived")
  for (const next of proposed.filter((row) => row.periodType === "teaching")) {
    const previous = currentTeaching.find((row) => row.periodNumber === next.periodNumber)
    if (!previous) {
      notes.push(`Add ${next.label} (${formatTime12h(next.startTime)} – ${formatTime12h(next.endTime)}).`)
      continue
    }
    if (previous.startTime !== next.startTime || previous.endTime !== next.endTime) {
      notes.push(
        `${previous.label} changes from ${formatTime12h(previous.startTime)} – ${formatTime12h(previous.endTime)} to ${formatTime12h(next.startTime)} – ${formatTime12h(next.endTime)}.`,
      )
    }
  }
  for (const previous of currentTeaching) {
    if (!proposed.some((row) => row.periodType === "teaching" && row.periodNumber === previous.periodNumber)) {
      notes.push(`${previous.label} would be archived.`)
    }
  }
  if (proposed.some((row) => row.periodType !== "teaching")) {
    notes.push("Breaks and lunch are rebuilt from the bell schedule. Existing teaching periods keep their classes.")
  }
  return notes
}

export async function previewBell(school: ResolvedSchool, input: BellPreviewInput) {
  await requireYear(school.id, input.academicYearId)
  const proposed = generateBellPeriods(input)
  const ctx = await contextFor(school.id, input.academicYearId)
  const notes = describeBellChange(ctx.periods, proposed)
  const removed = ctx.periods.filter(
    (period) =>
      period.status !== "archived" &&
      period.periodType === "teaching" &&
      !proposed.some((row) => row.periodNumber === period.periodNumber),
  )
  const affected = ctx.entries.filter((entry) => removed.some((period) => period.id === entry.periodId))
  const timeChanged = ctx.periods.filter((period) => {
    const next = proposed.find((row) => row.periodType === "teaching" && row.periodNumber === period.periodNumber)
    return next && (next.startTime !== period.startTime || next.endTime !== period.endTime)
  })
  const affectedByTime = ctx.entries.filter((entry) => timeChanged.some((period) => period.id === entry.periodId))
  return {
    periods: proposed.map((row) => ({
      ...row,
      startTime: formatTime12h(row.startTime),
      endTime: formatTime12h(row.endTime),
    })),
    changes: notes,
    affectedEntryCount: affected.length + affectedByTime.length,
    blockingEntryCount: affected.length,
    blockingMessage:
      affected.length > 0
        ? `${affected.length} classes still use a period that this bell schedule would remove. Reassign those classes before applying it.`
        : null,
  }
}

export async function applyBell(
  school: ResolvedSchool,
  actorId: string,
  input: BellPreviewInput & { confirm?: boolean },
  meta: Meta,
) {
  const preview = await previewBell(school, input)
  if (preview.blockingEntryCount > 0) {
    throw new ApiError(409, "PERIOD_IN_USE", preview.blockingMessage ?? "Some periods are still in use.")
  }
  if (preview.affectedEntryCount > 0 && !input.confirm) {
    return { applied: false as const, ...preview }
  }
  const proposed = generateBellPeriods(input)
  const db = getDb()
  await db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(timetablePeriods)
      .where(
        and(eq(timetablePeriods.schoolId, school.id), eq(timetablePeriods.academicYearId, input.academicYearId)),
      )
    const active = existing.filter((row) => row.status !== "archived")
    const usedIds = new Set<string>()
    for (const row of proposed) {
      if (row.periodType === "teaching") {
        const match = active.find((period) => period.periodType === "teaching" && period.periodNumber === row.periodNumber)
        if (match) {
          usedIds.add(match.id)
          await tx
            .update(timetablePeriods)
            .set({
              startTime: row.startTime,
              endTime: row.endTime,
              sortOrder: row.sortOrder,
              updatedAt: new Date(),
            })
            .where(eq(timetablePeriods.id, match.id))
        } else {
          await tx.insert(timetablePeriods).values({
            schoolId: school.id,
            academicYearId: input.academicYearId,
            periodNumber: row.periodNumber,
            label: row.label,
            startTime: row.startTime,
            endTime: row.endTime,
            sortOrder: row.sortOrder,
            periodType: "teaching",
            status: "active",
          })
        }
      }
    }
    for (const period of active.filter((row) => row.periodType === "teaching" && !usedIds.has(row.id))) {
      await tx
        .update(timetablePeriods)
        .set({ status: "archived", updatedAt: new Date() })
        .where(eq(timetablePeriods.id, period.id))
    }
    for (const period of active.filter((row) => row.periodType !== "teaching")) {
      await tx
        .update(timetablePeriods)
        .set({ status: "archived", updatedAt: new Date() })
        .where(eq(timetablePeriods.id, period.id))
    }
    for (const row of proposed.filter((item) => item.periodType !== "teaching")) {
      await tx.insert(timetablePeriods).values({
        schoolId: school.id,
        academicYearId: input.academicYearId,
        periodNumber: null,
        label: row.label,
        startTime: row.startTime,
        endTime: row.endTime,
        sortOrder: row.sortOrder,
        periodType: row.periodType,
        status: "active",
      })
    }
    await tx
      .insert(timetableBellSettings)
      .values({
        schoolId: school.id,
        academicYearId: input.academicYearId,
        schoolStartTime: input.schoolStartTime,
        teachingDurationMinutes: input.teachingDurationMinutes,
        shortBreakMinutes: input.shortBreakMinutes,
        lunchMinutes: input.lunchMinutes,
        teachingPeriodCount: input.teachingPeriodCount,
        lunchAfterPeriod: input.lunchAfterPeriod,
        timezone: SCHOOL_TIMEZONE,
      })
      .onConflictDoUpdate({
        target: [timetableBellSettings.schoolId, timetableBellSettings.academicYearId],
        set: {
          schoolStartTime: input.schoolStartTime,
          teachingDurationMinutes: input.teachingDurationMinutes,
          shortBreakMinutes: input.shortBreakMinutes,
          lunchMinutes: input.lunchMinutes,
          teachingPeriodCount: input.teachingPeriodCount,
          lunchAfterPeriod: input.lunchAfterPeriod,
          updatedAt: new Date(),
        },
      })
    await tx
      .delete(timetableBellBreaks)
      .where(
        and(eq(timetableBellBreaks.schoolId, school.id), eq(timetableBellBreaks.academicYearId, input.academicYearId)),
      )
    if (input.shortBreakAfterPeriods.length > 0) {
      await tx.insert(timetableBellBreaks).values(
        input.shortBreakAfterPeriods.map((afterTeachingPeriod) => ({
          schoolId: school.id,
          academicYearId: input.academicYearId,
          afterTeachingPeriod,
        })),
      )
    }
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_bell_updated",
    entityType: "timetable_bell_schedule",
    entityId: input.academicYearId,
    afterData: { changes: preview.changes, affectedEntryCount: preview.affectedEntryCount },
    ...meta,
  })
  return { applied: true as const, ...preview }
}
