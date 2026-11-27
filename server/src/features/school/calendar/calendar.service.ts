import { and, eq, gte, lte } from "drizzle-orm"

import { formatTime12h } from "../../../lib/time-12h"
import { eachDate } from "../../../lib/school-dates"
import { getDb } from "../../../db"
import {
  academicYears,
  schoolCalendarDefaultOverrides,
  schoolCalendarEntries,
  schoolCalendarSettings,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { listIndianHolidaysForYear } from "./indian-national-holidays"
import {
  assertHolidayTimetableAcknowledgement,
  recordHolidayAcknowledgement,
} from "../timetable/holiday-impact"
import type {
  CalendarDefaultOverride,
  CalendarEntryCreate,
  CalendarEntryUpdate,
  CalendarSettingsUpdate,
} from "./calendar.schemas"

type EntryRow = typeof schoolCalendarEntries.$inferSelect

function padMonth(month: number) {
  return month.toString().padStart(2, "0")
}

function monthRange(year: number, month: number) {
  const lastDay = new Date(year, month, 0).getDate()
  return {
    start: `${year}-${padMonth(month)}-01`,
    end: `${year}-${padMonth(month)}-${lastDay.toString().padStart(2, "0")}`,
  }
}

export type CalendarEntryPublic = {
  id: string
  kind: "holiday" | "event"
  title: string
  description: string | null
  startDate: string
  endDate: string
  startTime: string | null
  endTime: string | null
  allDay: boolean
  source: "custom" | "default_indian"
  defaultKey: string | null
  editable: boolean
  scope: "institution"
}

function toCustomPublic(row: EntryRow): CalendarEntryPublic {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description,
    startDate: row.startDate,
    endDate: row.endDate,
    startTime: row.startTime ? formatTime12h(row.startTime) : null,
    endTime: row.endTime ? formatTime12h(row.endTime) : null,
    allDay: row.allDay,
    source: "custom",
    defaultKey: null,
    editable: true,
    scope: "institution",
  }
}

async function ensureSettings(schoolId: string) {
  const db = getDb()
  const [existing] = await db
    .select()
    .from(schoolCalendarSettings)
    .where(eq(schoolCalendarSettings.schoolId, schoolId))
    .limit(1)
  if (existing) {
    return existing
  }
  const [created] = await db
    .insert(schoolCalendarSettings)
    .values({ schoolId, useDefaultIndianHolidays: true })
    .returning()
  return created!
}

export async function getCalendarSettings(school: ResolvedSchool) {
  const row = await ensureSettings(school.id)
  return {
    useDefaultIndianHolidays: row.useDefaultIndianHolidays,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function updateCalendarSettings(
  school: ResolvedSchool,
  actorId: string,
  body: CalendarSettingsUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const before = await getCalendarSettings(school)
  if (body.useDefaultIndianHolidays) {
    const years = await getDb()
      .select({ startDate: academicYears.startDate, endDate: academicYears.endDate })
      .from(academicYears)
      .where(eq(academicYears.schoolId, school.id))
    if (years.length > 0) {
      const start = years.reduce((min, year) => (year.startDate < min ? year.startDate : min), years[0]!.startDate)
      const end = years.reduce((max, year) => (year.endDate > max ? year.endDate : max), years[0]!.endDate)
      const dates: string[] = []
      const firstYear = Number(start.slice(0, 4))
      const lastYear = Number(end.slice(0, 4))
      for (let year = firstYear; year <= lastYear; year += 1) {
        for (const holiday of listIndianHolidaysForYear(year)) {
          if (holiday.date >= start && holiday.date <= end) {
            dates.push(holiday.date)
          }
        }
      }
      const impact = await assertHolidayTimetableAcknowledgement(
        school.id,
        dates,
        body.timetableResolution === "acknowledge",
      )
      await recordHolidayAcknowledgement(school.id, actorId, {
        defaultKey: "indian-defaults",
        startDate: start,
        endDate: end,
        affectedCount: impact.affectedCount,
      })
    }
  }
  const db = getDb()
  await ensureSettings(school.id)
  const [row] = await db
    .update(schoolCalendarSettings)
    .set({
      useDefaultIndianHolidays: body.useDefaultIndianHolidays,
      updatedAt: new Date(),
    })
    .where(eq(schoolCalendarSettings.schoolId, school.id))
    .returning()
  const after = {
    useDefaultIndianHolidays: row!.useDefaultIndianHolidays,
    updatedAt: row!.updatedAt.toISOString(),
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.calendar_settings_updated",
    entityType: "school_calendar_settings",
    entityId: school.id,
    beforeData: before,
    afterData: after,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return after
}

async function loadOverrides(schoolId: string, year: number) {
  const rows = await getDb()
    .select()
    .from(schoolCalendarDefaultOverrides)
    .where(
      and(
        eq(schoolCalendarDefaultOverrides.schoolId, schoolId),
        eq(schoolCalendarDefaultOverrides.calendarYear, year),
      ),
    )
  return new Map(rows.map((row) => [row.defaultKey, row]))
}

function buildDefaultEntries(
  schoolId: string,
  year: number,
  rangeStart: string,
  rangeEnd: string,
  overrides: Map<string, (typeof schoolCalendarDefaultOverrides.$inferSelect)>,
) {
  const items = listIndianHolidaysForYear(year)
  const merged: CalendarEntryPublic[] = []
  for (const item of items) {
    const override = overrides.get(item.key)
    if (override?.hidden) {
      continue
    }
    const date = override?.overrideDate ?? item.date
    if (date < rangeStart || date > rangeEnd) {
      continue
    }
    merged.push({
      id: `default:${year}:${item.key}`,
      kind: "holiday",
      title: override?.title ?? item.title,
      description: override?.description ?? item.description,
      startDate: date,
      endDate: date,
      startTime: null,
      endTime: null,
      allDay: true,
      source: "default_indian",
      defaultKey: item.key,
      editable: true,
      scope: "institution",
    })
  }
  return merged
}

export async function listCalendarMonth(school: ResolvedSchool, year: number, month: number) {
  const settings = await getCalendarSettings(school)
  const { start, end } = monthRange(year, month)
  const db = getDb()
  const customRows = await db
    .select()
    .from(schoolCalendarEntries)
    .where(
      and(
        eq(schoolCalendarEntries.schoolId, school.id),
        lte(schoolCalendarEntries.startDate, end),
        gte(schoolCalendarEntries.endDate, start),
      ),
    )
    .orderBy(schoolCalendarEntries.startDate)

  const entries = customRows.map(toCustomPublic)
  if (settings.useDefaultIndianHolidays) {
    const overrides = await loadOverrides(school.id, year)
    entries.push(...buildDefaultEntries(school.id, year, start, end, overrides))
    if (month === 1) {
      const prevOverrides = await loadOverrides(school.id, year - 1)
      entries.push(...buildDefaultEntries(school.id, year - 1, start, end, prevOverrides))
    }
    if (month === 12) {
      const nextOverrides = await loadOverrides(school.id, year + 1)
      entries.push(...buildDefaultEntries(school.id, year + 1, start, end, nextOverrides))
    }
  }
  entries.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title))
  return { settings, year, month, rangeStart: start, rangeEnd: end, entries }
}

async function getCustomEntry(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(schoolCalendarEntries)
    .where(and(eq(schoolCalendarEntries.schoolId, schoolId), eq(schoolCalendarEntries.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The calendar entry was not found.")
  }
  return row
}

export async function createCalendarEntry(
  school: ResolvedSchool,
  actorId: string,
  body: CalendarEntryCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const allDay = body.allDay ?? true
  let impact = { affectedCount: 0 }
  if (body.kind === "holiday") {
    impact = await assertHolidayTimetableAcknowledgement(
      school.id,
      eachDate(body.startDate, body.endDate),
      body.timetableResolution === "acknowledge",
    )
  }
  const db = getDb()
  const [row] = await db
    .insert(schoolCalendarEntries)
    .values({
      schoolId: school.id,
      kind: body.kind,
      title: body.title,
      description: body.description?.trim() || null,
      startDate: body.startDate,
      endDate: body.endDate,
      startTime: allDay ? null : body.startTime ?? null,
      endTime: allDay ? null : body.endTime ?? null,
      allDay,
    })
    .returning()
  if (!row) {
    throw new ApiError(500, "INTERNAL_ERROR", "The calendar entry could not be created.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.calendar_entry_created",
    entityType: "school_calendar_entry",
    entityId: row.id,
    afterData: toCustomPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  await recordHolidayAcknowledgement(school.id, actorId, {
    calendarEntryId: row.id,
    startDate: row.startDate,
    endDate: row.endDate,
    affectedCount: impact.affectedCount,
  })
  return toCustomPublic(row)
}

export async function updateCalendarEntry(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  body: CalendarEntryUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getCustomEntry(school.id, id)
  const allDay = body.allDay ?? current.allDay
  const next = {
    kind: body.kind ?? current.kind,
    title: body.title ?? current.title,
    description: body.description !== undefined ? body.description?.trim() || null : current.description,
    startDate: body.startDate ?? current.startDate,
    endDate: body.endDate ?? current.endDate,
    startTime: allDay ? null : body.startTime ?? current.startTime,
    endTime: allDay ? null : body.endTime ?? current.endTime,
    allDay,
  }
  if (next.startDate > next.endDate) {
    throw new ApiError(400, "VALIDATION_ERROR", "End date must be on or after start date.")
  }
  let impact = { affectedCount: 0 }
  if (next.kind === "holiday") {
    impact = await assertHolidayTimetableAcknowledgement(
      school.id,
      eachDate(next.startDate, next.endDate),
      body.timetableResolution === "acknowledge",
    )
  }
  const db = getDb()
  const [row] = await db
    .update(schoolCalendarEntries)
    .set({ ...next, updatedAt: new Date() })
    .where(and(eq(schoolCalendarEntries.id, id), eq(schoolCalendarEntries.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The calendar entry was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.calendar_entry_updated",
    entityType: "school_calendar_entry",
    entityId: row.id,
    beforeData: toCustomPublic(current),
    afterData: toCustomPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  await recordHolidayAcknowledgement(school.id, actorId, {
    calendarEntryId: row.id,
    startDate: row.startDate,
    endDate: row.endDate,
    affectedCount: impact.affectedCount,
  })
  return toCustomPublic(row)
}

export async function deleteCalendarEntry(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
  options?: { confirmRestore?: boolean },
) {
  const current = await getCustomEntry(school.id, id)
  if (current.kind === "holiday") {
    const { datesForCalendarRange, holidayRemovalImpact } = await import("../timetable/holiday-impact")
    const dates = datesForCalendarRange(current.startDate, current.endDate)
    const impact = await holidayRemovalImpact(school.id, dates)
    if (impact.affectedCount > 0 && !options?.confirmRestore) {
      throw new ApiError(
        409,
        "HOLIDAY_REMOVE_CONFLICT",
        `Removing this holiday would restore ${impact.affectedCount} scheduling conflict${impact.affectedCount === 1 ? "" : "s"}. Review the timetable and confirm to delete the holiday.`,
        impact.entries,
      )
    }
  }
  await getDb()
    .delete(schoolCalendarEntries)
    .where(and(eq(schoolCalendarEntries.id, id), eq(schoolCalendarEntries.schoolId, school.id)))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.calendar_entry_deleted",
    entityType: "school_calendar_entry",
    entityId: id,
    beforeData: toCustomPublic(current),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
}

export async function upsertDefaultOverride(
  school: ResolvedSchool,
  actorId: string,
  body: CalendarDefaultOverride,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const knownHoliday = listIndianHolidaysForYear(body.calendarYear).find((row) => row.key === body.defaultKey)
  if (!knownHoliday) {
    throw new ApiError(404, "NOT_FOUND", "That default holiday is not defined for this year.")
  }
  const db = getDb()
  const [existing] = await db
    .select()
    .from(schoolCalendarDefaultOverrides)
    .where(
      and(
        eq(schoolCalendarDefaultOverrides.schoolId, school.id),
        eq(schoolCalendarDefaultOverrides.defaultKey, body.defaultKey),
        eq(schoolCalendarDefaultOverrides.calendarYear, body.calendarYear),
      ),
    )
    .limit(1)
  const merged = {
    hidden: body.hidden ?? existing?.hidden ?? false,
    title: body.title !== undefined ? body.title?.trim() || null : (existing?.title ?? null),
    description:
      body.description !== undefined ? body.description?.trim() || null : (existing?.description ?? null),
    overrideDate: body.overrideDate !== undefined ? body.overrideDate ?? null : (existing?.overrideDate ?? null),
  }
  const holidayDate = merged.overrideDate ?? knownHoliday.date
  if (!merged.hidden) {
    const impact = await assertHolidayTimetableAcknowledgement(
      school.id,
      [holidayDate],
      body.timetableResolution === "acknowledge",
    )
    await recordHolidayAcknowledgement(school.id, actorId, {
      defaultKey: body.defaultKey,
      startDate: holidayDate,
      endDate: holidayDate,
      affectedCount: impact.affectedCount,
    })
  }
  let rowId: string
  if (existing) {
    const [row] = await db
      .update(schoolCalendarDefaultOverrides)
      .set({ ...merged, updatedAt: new Date() })
      .where(eq(schoolCalendarDefaultOverrides.id, existing.id))
      .returning()
    rowId = row!.id
  } else {
    const [row] = await db
      .insert(schoolCalendarDefaultOverrides)
      .values({
        schoolId: school.id,
        defaultKey: body.defaultKey,
        calendarYear: body.calendarYear,
        ...merged,
      })
      .returning()
    rowId = row!.id
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.calendar_default_override_updated",
    entityType: "school_calendar_default_override",
    entityId: rowId,
    afterData: { ...body, ...merged },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return body
}