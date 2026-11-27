import { and, eq, gte, lte } from "drizzle-orm"

import { getDb } from "../../../db"
import { schoolCalendarDefaultOverrides, schoolCalendarEntries, schoolCalendarSettings } from "../../../db/schema"
import { eachDate } from "../../../lib/school-dates"
import { listIndianHolidaysForYear } from "./indian-national-holidays"

export type HolidayDay = {
  date: string
  title: string
  description: string | null
}

function yearsTouched(start: string, end: string): number[] {
  const first = Number(start.slice(0, 4))
  const last = Number(end.slice(0, 4))
  const years: number[] = []
  for (let year = first; year <= last; year += 1) {
    years.push(year)
  }
  return years
}

/** Full-day holidays from the academic calendar. Events are not holidays. */
export async function listHolidayDays(schoolId: string, start: string, end: string): Promise<HolidayDay[]> {
  const db = getDb()
  const byDate = new Map<string, HolidayDay>()

  const custom = await db
    .select()
    .from(schoolCalendarEntries)
    .where(
      and(
        eq(schoolCalendarEntries.schoolId, schoolId),
        eq(schoolCalendarEntries.kind, "holiday"),
        lte(schoolCalendarEntries.startDate, end),
        gte(schoolCalendarEntries.endDate, start),
      ),
    )

  for (const row of custom) {
    const from = row.startDate > start ? row.startDate : start
    const to = row.endDate < end ? row.endDate : end
    for (const date of eachDate(from, to)) {
      byDate.set(date, {
        date,
        title: row.title,
        description: row.description,
      })
    }
  }

  const [settings] = await db
    .select()
    .from(schoolCalendarSettings)
    .where(eq(schoolCalendarSettings.schoolId, schoolId))
    .limit(1)

  if (settings?.useDefaultIndianHolidays !== false) {
    for (const year of yearsTouched(start, end)) {
      const overrides = await db
        .select()
        .from(schoolCalendarDefaultOverrides)
        .where(
          and(
            eq(schoolCalendarDefaultOverrides.schoolId, schoolId),
            eq(schoolCalendarDefaultOverrides.calendarYear, year),
          ),
        )
      const overrideMap = new Map(overrides.map((row) => [row.defaultKey, row]))
      for (const holiday of listIndianHolidaysForYear(year)) {
        const override = overrideMap.get(holiday.key)
        if (override?.hidden) {
          continue
        }
        const date = override?.overrideDate ?? holiday.date
        if (date < start || date > end) {
          continue
        }
        if (byDate.has(date)) {
          continue
        }
        byDate.set(date, {
          date,
          title: override?.title ?? holiday.title,
          description: override?.description ?? holiday.description,
        })
      }
    }
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}
