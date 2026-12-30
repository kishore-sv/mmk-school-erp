import { formatDisplayDateTime } from "@/lib/format-display-date"

/**
 * Visual tokens for in-app notifications. Icon keys must match `icon` on each entry in
 * server/src/features/realtime/notifications/notification-registry.ts.
 */
export const NOTIFICATION_ICON_DEFINITIONS = {
  bell: {
    iconKey: "bell",
    accent: "slate",
    iconClass: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  },
  calendar: {
    iconKey: "calendar",
    accent: "sky",
    iconClass: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  },
  "calendar-x": {
    iconKey: "calendar-x",
    accent: "rose",
    iconClass: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  },
  "user-check": {
    iconKey: "user-check",
    accent: "rose",
    iconClass: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  },
  wallet: {
    iconKey: "wallet",
    accent: "amber",
    iconClass: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  },
  megaphone: {
    iconKey: "megaphone",
    accent: "violet",
    iconClass: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  },
  message: {
    iconKey: "message",
    accent: "slate",
    iconClass: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  },
  "school-exam": {
    iconKey: "school-exam",
    accent: "indigo",
    iconClass: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  },
} as const

export type NotificationIconKey = keyof typeof NOTIFICATION_ICON_DEFINITIONS

/** Default icon per notification type (mirrors notification-registry.ts). */
export const NOTIFICATION_TYPE_ICON_KEY: Record<string, NotificationIconKey> = {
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
  ADMISSION_APPLICATION_SUBMITTED: "bell",
  ADMISSION_CORRECTION_SUBMITTED: "bell",
  ADMISSION_PARENT_ENQUIRY_NEW: "message",
  ADMISSION_PARENT_ENQUIRY_REPLY: "message",
  ADMISSION_PUBLIC_ENQUIRY_RECEIVED: "bell",
  ADMISSION_PAYMENT_ATTENTION: "wallet",
  ADMISSION_APPLICATION_REOPENED: "bell",
  ADMISSION_CORRECTION_DEADLINE_MISSED: "bell",
  ADMISSION_APPLICATION_ACCEPTED: "bell",
  ADMISSION_ENROLLMENT_ATTENTION: "bell",
}

/** Fallback when type/iconKey is unknown. */
export const NOTIFICATION_CATEGORY_ICON_KEY: Record<string, NotificationIconKey> = {
  system: "bell",
  attendance: "calendar-x",
  academics: "calendar",
  fees: "wallet",
  announcements: "megaphone",
  examination: "school-exam",
  communication: "message",
  admissions: "bell",
}

export type NotificationVisual = (typeof NOTIFICATION_ICON_DEFINITIONS)[NotificationIconKey]

export function resolveNotificationVisual(input: {
  type?: string | null
  iconKey?: string | null
  category?: string | null
}): NotificationVisual {
  const keyFromIcon = input.iconKey && input.iconKey in NOTIFICATION_ICON_DEFINITIONS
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
  if (diffSec < 60) {
    return "Just now"
  }
  const diffMin = Math.round(diffSec / 60)
  if (diffMin < 60) {
    return `${diffMin} min ago`
  }
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) {
    return `${diffHr} hour${diffHr === 1 ? "" : "s"} ago`
  }
  const diffDay = Math.round(diffHr / 24)
  if (diffDay < 7) {
    return `${diffDay} day${diffDay === 1 ? "" : "s"} ago`
  }
  return formatDisplayDateTime(iso)
}