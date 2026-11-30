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

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

export function formatDisplayDateLong(value: string | null | undefined): string {
  const match = value?.trim() ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim()) : null
  if (!match) {
    return "-"
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day)),
  )
  return `${weekday}, ${day} ${MONTHS[month - 1]} ${year}`
}

/** e.g. 22nd November, 2026 to 28th November, 2026 */
export function formatWeekRangeLong(from: string, to: string): string {
  return `${formatDisplayDateLong(from)} to ${formatDisplayDateLong(to)}`
}

/** Inbox message header: Wed, Nov 25, 03:38 PM (Asia/Kolkata). */
export function formatAnnouncementInboxDateTime(value: string | null | undefined): string {
  if (!value?.trim()) {
    return "—"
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
    return "—"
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