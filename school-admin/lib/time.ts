/** 12-hour clock for all School Admin time labels and inputs (e.g. `9:00 AM`). */

const DISPLAY_RE = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
const STORAGE_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export function formatTime12h(value: string | null | undefined): string {
  if (!value) {
    return ""
  }
  if (DISPLAY_RE.test(value.trim())) {
    return normalizeTime12hDisplay(value)
  }
  if (!STORAGE_RE.test(value)) {
    return value
  }
  const [hourRaw, minute] = value.split(":")
  const hour = Number(hourRaw)
  const suffix = hour >= 12 ? "PM" : "AM"
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  return `${hour12}:${minute} ${suffix}`
}

export function normalizeTime12hDisplay(input: string): string {
  const match = input.trim().match(DISPLAY_RE)
  if (!match) {
    return input.trim()
  }
  const hour = Number(match[1])
  const minute = match[2]
  const meridiem = match[3]!.toUpperCase()
  return `${hour}:${minute} ${meridiem}`
}

export function parseTime12hTo24(input: string): string | null {
  const trimmed = input.trim()
  if (STORAGE_RE.test(trimmed)) {
    return trimmed
  }
  const match = trimmed.match(DISPLAY_RE)
  if (!match) {
    return null
  }
  let hour = Number(match[1])
  const minute = match[2]
  const meridiem = match[3]!.toUpperCase()
  if (hour < 1 || hour > 12) {
    return null
  }
  if (meridiem === "AM") {
    if (hour === 12) {
      hour = 0
    }
  } else if (hour !== 12) {
    hour += 12
  }
  return `${hour.toString().padStart(2, "0")}:${minute}`
}

export function defaultTime12h(hour24: number, minute: number): string {
  return formatTime12h(`${hour24.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`)
}

/** Value for `<input type="time">` (`HH:MM` 24-hour). */
export function toTimeInputValue(value: string | null | undefined): string {
  if (!value) {
    return ""
  }
  return parseTime12hTo24(value) ?? ""
}

/** Convert browser `type="time"` value to 12-hour display/API string. */
export function fromTimeInputValue(hhmm24: string): string {
  if (!hhmm24) {
    return ""
  }
  return formatTime12h(hhmm24)
}

export const TIME_12H_HINT = "Your browser time picker is used. Times are saved and shown as 12-hour with AM or PM."

const SCHOOL_TZ_OFFSET = "+05:30"

/** Combine `YYYY-MM-DD` and 12-hour time into an ISO 8601 timestamp (Asia/Kolkata). */
export function combineSchoolDateAndTime(date: string, time12h: string): string | null {
  if (!date.trim() || !time12h.trim()) {
    return null
  }
  const time24 = parseTime12hTo24(time12h)
  if (!time24) {
    return null
  }
  return `${date}T${time24}:00${SCHOOL_TZ_OFFSET}`
}

/** Split a school-timezone ISO timestamp into date (`YYYY-MM-DD`) and 12-hour time for forms. */
export function splitSchoolDateTime(iso: string | null | undefined): { date: string; time: string } {
  if (!iso) {
    return { date: "", time: "" }
  }
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/)
  if (!match) {
    return { date: "", time: "" }
  }
  return {
    date: match[1]!,
    time: defaultTime12h(Number(match[2]), Number(match[3])),
  }
}