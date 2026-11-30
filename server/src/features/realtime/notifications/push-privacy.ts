import type { NotificationTypeDefinition } from "./notification-types"

export type PushSurfaceContent = {
  title: string
  body: string
  lockScreenSafe: boolean
}

const SENSITIVE_VARIABLE_PATTERNS = [
  /studentName/i,
  /studentId/i,
  /parentName/i,
  /feeAmount/i,
  /amount/i,
  /mark/i,
  /grade/i,
  /attendance/i,
] as const

const SENSITIVE_CATEGORIES = new Set(["attendance", "fees", "academics", "examination"])

function typeIsSensitive(definition: NotificationTypeDefinition): boolean {
  if (SENSITIVE_CATEGORIES.has(definition.category)) {
    return true
  }
  return definition.variables.some((name) =>
    SENSITIVE_VARIABLE_PATTERNS.some((pattern) => pattern.test(name)),
  )
}

const GENERIC_PUSH_COPY: Record<string, { title: string; body: string }> = {
  attendance: {
    title: "Attendance update",
    body: "Open MMK School ERP to view attendance details.",
  },
  fees: {
    title: "Fee update",
    body: "Open MMK School ERP to view fee details.",
  },
  academics: {
    title: "Academic update",
    body: "Open MMK School ERP to view details.",
  },
  examination: {
    title: "Examination update",
    body: "Open MMK School ERP to view details.",
  },
  announcements: {
    title: "New announcement",
    body: "Open MMK School ERP to read the announcement.",
  },
  default: {
    title: "New notification",
    body: "Open MMK School ERP to view details.",
  },
}

export function pushContentForNotificationType(
  definition: NotificationTypeDefinition,
  renderedTitle: string,
  renderedBody: string,
): PushSurfaceContent {
  if (!definition.channels.push) {
    return { title: renderedTitle, body: renderedBody, lockScreenSafe: false }
  }
  if (!typeIsSensitive(definition)) {
    if (definition.type === "ANNOUNCEMENT_PUBLISHED") {
      const announcementCopy = GENERIC_PUSH_COPY.announcements
      return {
        title: announcementCopy.title,
        body: announcementCopy.body,
        lockScreenSafe: true,
      }
    }
    return { title: renderedTitle, body: renderedBody, lockScreenSafe: true }
  }

  const copy = GENERIC_PUSH_COPY[definition.category as keyof typeof GENERIC_PUSH_COPY] ?? GENERIC_PUSH_COPY.default
  return { title: copy.title, body: copy.body, lockScreenSafe: true }
}

export function isSensitiveNotificationType(definition: NotificationTypeDefinition): boolean {
  return typeIsSensitive(definition)
}