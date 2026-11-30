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