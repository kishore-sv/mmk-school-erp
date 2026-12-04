/** Calendar UI colors (aligned with school calendar screen). */
export const HOLIDAY_CALENDAR_COLOR = "#ef4444"

export const EVENT_CALENDAR_ACCENT = "#0ea5e9"

const EVENT_CARD_COLORS = ["#3b82f6", "#22c55e", "#facc15", "#a855f7", "#14b8a6", "#f97316"] as const

export function eventCardColor(entryId: string): string {
  let hash = 0
  for (let i = 0; i < entryId.length; i++) {
    hash = (hash * 31 + entryId.charCodeAt(i)) >>> 0
  }
  return EVENT_CARD_COLORS[hash % EVENT_CARD_COLORS.length]!
}

export function calendarKindBackground(kind: "holiday" | "event", entryId: string): string {
  return kind === "holiday" ? HOLIDAY_CALENDAR_COLOR : eventCardColor(entryId)
}