/** Central government-style Indian national / gazetted holidays for school calendars. */

export type IndianHolidayTemplate = {
  key: string
  title: string
  description?: string
  /** MM-DD for fixed holidays. */
  fixedMonthDay?: string
  /** ISO date per calendar year when the date moves (lunar / gazette). */
  yearlyDates?: Partial<Record<number, string>>
}

/** Variable dates sourced from published India gazetted holiday lists (2025–2031). */
const YEARLY_GAZETTE: IndianHolidayTemplate[] = [
  { key: "holi", title: "Holi", yearlyDates: { 2025: "2025-03-14", 2026: "2026-03-03", 2027: "2027-03-23", 2028: "2028-03-11", 2029: "2029-03-01", 2030: "2030-03-20", 2031: "2031-03-09" } },
  { key: "good-friday", title: "Good Friday", yearlyDates: { 2025: "2025-04-18", 2026: "2026-04-03", 2027: "2027-03-26", 2028: "2028-04-14", 2029: "2029-03-30", 2030: "2030-04-19", 2031: "2031-04-04" } },
  { key: "eid-ul-fitr", title: "Eid ul-Fitr", yearlyDates: { 2025: "2025-03-31", 2026: "2026-03-21", 2027: "2027-03-10", 2028: "2028-02-28", 2029: "2029-02-16", 2030: "2030-02-06", 2031: "2031-01-26" } },
  { key: "eid-ul-adha", title: "Eid ul-Adha", yearlyDates: { 2025: "2025-06-07", 2026: "2026-05-27", 2027: "2027-05-17", 2028: "2028-05-05", 2029: "2029-04-24", 2030: "2030-04-14", 2031: "2031-04-03" } },
  { key: "moharram", title: "Muharram", yearlyDates: { 2025: "2025-07-06", 2026: "2026-06-26", 2027: "2027-06-16", 2028: "2028-06-04", 2029: "2029-05-25", 2030: "2030-05-14", 2031: "2031-05-04" } },
  { key: "milad-un-nabi", title: "Milad-un-Nabi", yearlyDates: { 2025: "2025-09-05", 2026: "2026-08-26", 2027: "2027-08-16", 2028: "2028-08-04", 2029: "2029-07-25", 2030: "2030-07-14", 2031: "2031-07-04" } },
  { key: "mahavir-jayanti", title: "Mahavir Jayanti", yearlyDates: { 2025: "2025-04-10", 2026: "2026-03-31", 2027: "2027-04-19", 2028: "2028-04-07", 2029: "2029-03-28", 2030: "2030-04-16", 2031: "2031-04-05" } },
  { key: "buddha-purnima", title: "Buddha Purnima", yearlyDates: { 2025: "2025-05-12", 2026: "2026-05-01", 2027: "2027-05-21", 2028: "2028-05-09", 2029: "2029-04-29", 2030: "2030-05-18", 2031: "2031-05-07" } },
  { key: "dussehra", title: "Dussehra", yearlyDates: { 2025: "2025-10-02", 2026: "2026-10-20", 2027: "2027-10-09", 2028: "2028-09-28", 2029: "2029-10-18", 2030: "2030-10-07", 2031: "2031-09-26" } },
  { key: "diwali", title: "Diwali (Deepavali)", yearlyDates: { 2025: "2025-10-20", 2026: "2026-11-08", 2027: "2027-10-29", 2028: "2028-10-17", 2029: "2029-11-05", 2030: "2030-10-26", 2031: "2031-11-14" } },
  { key: "guru-nanak-jayanti", title: "Guru Nanak Jayanti", yearlyDates: { 2025: "2025-11-05", 2026: "2026-11-24", 2027: "2027-11-14", 2028: "2028-11-02", 2029: "2029-11-22", 2030: "2030-11-11", 2031: "2031-11-01" } },
]

const FIXED_NATIONAL: IndianHolidayTemplate[] = [
  { key: "new-year", title: "New Year's Day", fixedMonthDay: "01-01", description: "1 January" },
  { key: "republic-day", title: "Republic Day", fixedMonthDay: "01-26", description: "26 January" },
  { key: "independence-day", title: "Independence Day", fixedMonthDay: "08-15", description: "15 August" },
  { key: "gandhi-jayanti", title: "Gandhi Jayanti", fixedMonthDay: "10-02", description: "2 October" },
  { key: "christmas", title: "Christmas", fixedMonthDay: "12-25", description: "25 December" },
]

export const INDIAN_HOLIDAY_TEMPLATES: IndianHolidayTemplate[] = [...FIXED_NATIONAL, ...YEARLY_GAZETTE]

export function resolveIndianHolidayDate(template: IndianHolidayTemplate, year: number): string | null {
  if (template.fixedMonthDay) {
    return `${year}-${template.fixedMonthDay}`
  }
  return template.yearlyDates?.[year] ?? null
}

export function listIndianHolidaysForYear(year: number) {
  const rows: Array<{ key: string; title: string; description: string | null; date: string }> = []
  for (const template of INDIAN_HOLIDAY_TEMPLATES) {
    const date = resolveIndianHolidayDate(template, year)
    if (!date) {
      continue
    }
    rows.push({
      key: template.key,
      title: template.title,
      description: template.description ?? null,
      date,
    })
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date))
}