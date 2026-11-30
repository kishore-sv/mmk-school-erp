/** Display ISO calendar dates as DD/MM/YYYY. */
export function formatDisplayDate(value: string | null | undefined): string {
  if (!value?.trim()) {
    return "-"
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) {
    return value
  }
  return `${match[3]}/${match[2]}/${match[1]}`
}

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) {
    return null
  }
  return {
    year: Number.parseInt(match[1]!, 10),
    month: Number.parseInt(match[2]!, 10),
    day: Number.parseInt(match[3]!, 10),
  }
}

function ordinalDay(day: number): string {
  if (day >= 11 && day <= 13) {
    return `${day}th`
  }
  switch (day % 10) {
    case 1:
      return `${day}st`
    case 2:
      return `${day}nd`
    case 3:
      return `${day}rd`
    default:
      return `${day}th`
  }
}

/** e.g. 22nd November, 2026 */
export function formatDisplayDateLong(value: string | null | undefined): string {
  const parsed = value?.trim() ? parseIsoDate(value) : null
  if (!parsed) {
    return "-"
  }
  const monthName = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)))
  return `${ordinalDay(parsed.day)} ${monthName}, ${parsed.year}`
}

/** e.g. 22nd November, 2026 to 28th November, 2026 */
export function formatWeekRangeLong(from: string, to: string): string {
  return `${formatDisplayDateLong(from)} to ${formatDisplayDateLong(to)}`
}

/** Inbox message header: Wed, Nov 25, 03:38 PM (Asia/Kolkata). */
export function formatAnnouncementInboxDateTime(value: string | null | undefined): string {
  if (!value?.trim()) {
    return "-"
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}

/** ISO date-time in DD/MM/YYYY, hh:mm AM/PM (Asia/Kolkata). */
export function formatDisplayDateTime(value: string | null | undefined): string {
  if (!value?.trim()) {
    return "-"
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}