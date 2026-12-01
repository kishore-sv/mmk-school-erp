import { ApiError } from "../../platform/errors"
import {
  assertTemplateVariables,
  renderNotificationTemplate,
} from "./notification-templates"
import type { NotificationTypeDefinition } from "./notification-types"
import { resolveNotificationActionKey } from "./notification-routes"

export const notificationRegistry = {
  LEGACY_IN_APP: {
    type: "LEGACY_IN_APP",
    category: "system",
    priority: "normal",
    icon: "bell",
    title: "{title}",
    message: "{body}",
    destination: null,
    channels: { inApp: true, push: false },
    actionable: false,
    variables: ["title", "body"],
  },
  CUSTOM: {
    type: "CUSTOM",
    category: "system",
    priority: "normal",
    icon: "bell",
    title: "{title}",
    message: "{body}",
    destination: null,
    channels: { inApp: true, push: true },
    actionable: false,
    variables: ["title", "body"],
  },
  STUDENT_ABSENT: {
    type: "STUDENT_ABSENT",
    category: "attendance",
    priority: "high",
    icon: "calendar-x",
    title: "Attendance Alert",
    message: "{studentName} was marked absent.",
    destination: { type: "route", routeKey: "attendance.student" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["studentName", "studentId"],
  },
  FEE_REMINDER: {
    type: "FEE_REMINDER",
    category: "fees",
    priority: "high",
    icon: "wallet",
    title: "Fee Reminder",
    message: "A fee payment is due for {studentName}.",
    destination: { type: "route", routeKey: "fees.student-payment" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["studentName", "studentId"],
  },
  ANNOUNCEMENT_PUBLISHED: {
    type: "ANNOUNCEMENT_PUBLISHED",
    category: "announcements",
    priority: "normal",
    icon: "megaphone",
    title: "{announcementTitle}",
    message: "Open to read the full announcement.",
    destination: { type: "route", routeKey: "announcements.detail" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["announcementTitle", "announcementId"],
  },
  CHAT_MESSAGE_RECEIVED: {
    type: "CHAT_MESSAGE_RECEIVED",
    category: "communication",
    priority: "normal",
    icon: "message",
    title: "New message",
    message: "You have a new message",
    destination: { type: "route", routeKey: "chat.conversation" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["contextTitle"],
  },
} as const satisfies Record<string, NotificationTypeDefinition>

export type NotificationTypeKey = keyof typeof notificationRegistry

export function getNotificationDefinition(type: string): NotificationTypeDefinition {
  const definition = notificationRegistry[type as NotificationTypeKey]
  if (!definition) {
    throw new ApiError(400, "VALIDATION_ERROR", `Unknown notification type: ${type}`)
  }
  return definition
}

export function renderNotificationContent(
  type: NotificationTypeKey,
  variables: Record<string, string>,
): {
  definition: NotificationTypeDefinition
  title: string
  body: string
  actionKey: string | null
} {
  const definition = getNotificationDefinition(type)
  assertTemplateVariables(definition.variables, variables)
  const title = renderNotificationTemplate(definition.title, variables)
  const body = renderNotificationTemplate(definition.message, variables)
  const actionKey = definition.destination?.routeKey ?? null
  if (actionKey) {
    const route = resolveNotificationActionKey(actionKey)
    if (!route) {
      throw new ApiError(400, "VALIDATION_ERROR", `Unknown notification route key: ${actionKey}`)
    }
  }
  return { definition, title, body, actionKey }
}