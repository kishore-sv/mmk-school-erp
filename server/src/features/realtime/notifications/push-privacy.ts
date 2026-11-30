import type { NotificationTypeDefinition } from "./notification-types"

export type PushSurfacePolicy = "generic" | "approved_non_sensitive"

export type PushSurfaceContent = {
  title: string
  body: string
  lockScreenSafe: boolean
}

export type PushSurfaceOptions = {
  pushSurfacePolicy?: PushSurfacePolicy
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

/** Heuristics for free-form custom notification copy. */
const CUSTOM_SENSITIVE_CONTENT_PATTERNS = [
  /\bmarks?\b/i,
  /\bgrade\b/i,
  /\battendance\b/i,
  /₹|rs\.?\s*\d|\bfee\b.*\d/i,
  /\b(scored|secured)\b.*\d/i,
  /\b\d{1,3}\s*\/\s*\d{1,3}\b/,
] as const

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
  communication: {
    title: "New message",
    body: "Open MMK School ERP to view your message.",
  },
  custom: {
    title: "New notification",
    body: "Open MMK School ERP to view details.",
  },
  default: {
    title: "New notification",
    body: "Open MMK School ERP to view details.",
  },
}

function typeIsSensitive(definition: NotificationTypeDefinition): boolean {
  if (SENSITIVE_CATEGORIES.has(definition.category)) {
    return true
  }
  return definition.variables.some((name) =>
    SENSITIVE_VARIABLE_PATTERNS.some((pattern) => pattern.test(name)),
  )
}

export function customNotificationCopyLooksSensitive(title: string, body: string): boolean {
  const combined = `${title}\n${body}`
  return CUSTOM_SENSITIVE_CONTENT_PATTERNS.some((pattern) => pattern.test(combined))
}

export function resolvePushSurfacePolicyFromMetadata(
  metadata: Record<string, unknown> | null | undefined,
): PushSurfacePolicy {
  const raw = metadata?.pushSurfacePolicy
  return raw === "approved_non_sensitive" ? "approved_non_sensitive" : "generic"
}

function genericCopyFor(definition: NotificationTypeDefinition): { title: string; body: string } {
  if (definition.type === "CUSTOM") {
    return GENERIC_PUSH_COPY.custom ?? GENERIC_PUSH_COPY.default
  }
  return GENERIC_PUSH_COPY[definition.category as keyof typeof GENERIC_PUSH_COPY] ?? GENERIC_PUSH_COPY.default
}

export function pushContentForNotificationType(
  definition: NotificationTypeDefinition,
  renderedTitle: string,
  renderedBody: string,
  options?: PushSurfaceOptions,
): PushSurfaceContent {
  if (!definition.channels.push) {
    return { title: renderedTitle, body: renderedBody, lockScreenSafe: false }
  }

  if (definition.type === "CUSTOM") {
    const policy = options?.pushSurfacePolicy ?? "generic"
    if (policy === "approved_non_sensitive") {
      return { title: renderedTitle, body: renderedBody, lockScreenSafe: true }
    }
    const copy = GENERIC_PUSH_COPY.custom ?? GENERIC_PUSH_COPY.default
    return { title: copy.title, body: copy.body, lockScreenSafe: true }
  }

  if (!typeIsSensitive(definition)) {
    if (definition.type === "ANNOUNCEMENT_PUBLISHED") {
      const announcementCopy = GENERIC_PUSH_COPY.announcements ?? GENERIC_PUSH_COPY.default
      return {
        title: announcementCopy.title,
        body: announcementCopy.body,
        lockScreenSafe: true,
      }
    }
    return { title: renderedTitle, body: renderedBody, lockScreenSafe: true }
  }

  const copy = genericCopyFor(definition)
  return { title: copy.title, body: copy.body, lockScreenSafe: true }
}

export function isSensitiveNotificationType(definition: NotificationTypeDefinition): boolean {
  if (definition.type === "CUSTOM") {
    return true
  }
  return typeIsSensitive(definition)
}