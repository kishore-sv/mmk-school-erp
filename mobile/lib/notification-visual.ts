import { formatDisplayDateTime } from "./format-display-date"

export const NOTIFICATION_ICON_DEFINITIONS = {
  bell: { iconKey: "bell" as const, bg: "#f1f5f9", fg: "#475569", ionName: "notifications-outline" as const },
  calendar: { iconKey: "calendar" as const, bg: "#e0f2fe", fg: "#0369a1", ionName: "calendar-outline" as const },
  "calendar-x": { iconKey: "calendar-x" as const, bg: "#ffe4e6", fg: "#be123c", ionName: "calendar-outline" as const },
  "user-check": { iconKey: "user-check" as const, bg: "#ffe4e6", fg: "#be123c", ionName: "person-outline" as const },
  wallet: { iconKey: "wallet" as const, bg: "#fef3c7", fg: "#b45309", ionName: "wallet-outline" as const },
  megaphone: { iconKey: "megaphone" as const, bg: "#ede9fe", fg: "#6d28d9", ionName: "megaphone-outline" as const },
  message: { iconKey: "message" as const, bg: "#f1f5f9", fg: "#475569", ionName: "chatbubble-outline" as const },
  "school-exam": { iconKey: "school-exam" as const, bg: "#e0e7ff", fg: "#4338ca", ionName: "school-outline" as const },
}

export type NotificationIconKey = keyof typeof NOTIFICATION_ICON_DEFINITIONS

const NOTIFICATION_TYPE_ICON_KEY: Record<string, NotificationIconKey> = {
  LEGACY_IN_APP: "bell",
  CUSTOM: "bell",
  STUDENT_MARKED_ABSENT: "calendar-x",
  TEACHER_MARKED_ABSENT: "user-check",
  TIMETABLE_PERIOD_CANCELLED: "calendar",
  TIMETABLE_PERIOD_RESCHEDULED: "calendar",
  TIMETABLE_TEACHER_CHANGED: "calendar",
  TIMETABLE_SUBJECT_CHANGED: "calendar",
  TIMETABLE_PERIOD_UPDATED: "calendar",
  FEE_REMINDER: "wallet",
  ANNOUNCEMENT_PUBLISHED: "megaphone",
  CHAT_MESSAGE_RECEIVED: "message",
  EXAMINATION_MARKS_ENTRY_OPENED: "school-exam",
  EXAMINATION_MARKS_SUBMITTED: "school-exam",
  EXAMINATION_RESULTS_PUBLISHED_STUDENT: "school-exam",
  EXAMINATION_RESULTS_PUBLISHED_GUARDIAN: "school-exam",
  EXAMINATION_TIMETABLE_PUBLISHED_STUDENT: "school-exam",
  EXAMINATION_TIMETABLE_PUBLISHED_GUARDIAN: "school-exam",
  EXAMINATION_HALL_TICKETS_PUBLISHED_STUDENT: "school-exam",
  EXAMINATION_HALL_TICKETS_PUBLISHED_GUARDIAN: "school-exam",
  HOMEWORK_PUBLISHED_STUDENT: "calendar",
  HOMEWORK_PUBLISHED_GUARDIAN: "calendar",
}

const NOTIFICATION_CATEGORY_ICON_KEY: Record<string, NotificationIconKey> = {
  system: "bell",
  attendance: "calendar-x",
  academics: "calendar",
  fees: "wallet",
  announcements: "megaphone",
  examination: "school-exam",
  communication: "message",
}

export function resolveNotificationVisual(input: {
  type?: string | null
  iconKey?: string | null
  category?: string | null
}) {
  const keyFromIcon =
    input.iconKey && input.iconKey in NOTIFICATION_ICON_DEFINITIONS
      ? (input.iconKey as NotificationIconKey)
      : null
  if (keyFromIcon) {
    return NOTIFICATION_ICON_DEFINITIONS[keyFromIcon]
  }
  const keyFromType = input.type ? NOTIFICATION_TYPE_ICON_KEY[input.type] : undefined
  if (keyFromType) {
    return NOTIFICATION_ICON_DEFINITIONS[keyFromType]
  }
  const keyFromCategory = input.category ? NOTIFICATION_CATEGORY_ICON_KEY[input.category] : undefined
  if (keyFromCategory) {
    return NOTIFICATION_ICON_DEFINITIONS[keyFromCategory]
  }
  return NOTIFICATION_ICON_DEFINITIONS.bell
}

export function formatNotificationTimestamp(iso: string): string {
  const date = new Date(iso)
  const diffMs = Date.now() - date.getTime()
  const diffSec = Math.round(diffMs / 1000)
  if (diffSec < 60) return "Just now"
  const diffMin = Math.round(diffSec / 60)
  if (diffMin < 60) return `${diffMin} min ago`
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? "" : "s"} ago`
  const diffDay = Math.round(diffHr / 24)
  if (diffDay < 7) return `${diffDay} day${diffDay === 1 ? "" : "s"} ago`
  return formatDisplayDateTime(iso)
}