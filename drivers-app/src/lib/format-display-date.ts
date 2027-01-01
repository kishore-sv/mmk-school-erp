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
] as const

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

export function formatDisplayTime(value: string | null | undefined): string {
  if (!value?.trim()) {
    return "-"
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}

export function formatTripDurationMinutes(
  startedAt: string | null | undefined,
  endedAt: string | null | undefined,
): string | null {
  if (!startedAt || !endedAt) {
    return null
  }
  const start = new Date(startedAt).getTime()
  const end = new Date(endedAt).getTime()
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return null
  }
  const mins = Math.round((end - start) / 60_000)
  if (mins < 60) {
    return `${mins} min`
  }
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h} h ${m} min` : `${h} h`
}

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