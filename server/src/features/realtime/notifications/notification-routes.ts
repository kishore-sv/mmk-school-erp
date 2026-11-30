import type { RecipientKind } from "../recipient"

export type NotificationApp = "platform_admin" | "school_admin" | "portal" | "mobile"

export type NotificationRouteDefinition = {
  actionKey: string
  description: string
  routeKey: string
  requiredParams: readonly string[]
  supportedRoles: readonly RecipientKind[]
  permissionKey?: string
  destinations: Partial<Record<NotificationApp, string>>
  fallback: Partial<Record<NotificationApp, string>>
}

export const notificationRouteRegistry: Record<string, NotificationRouteDefinition> = {
  "attendance.student": {
    actionKey: "attendance.student",
    description: "Student attendance detail",
    routeKey: "attendance.student",
    requiredParams: ["studentId"],
    supportedRoles: ["school_admin", "portal_teacher", "portal_parent"],
    permissionKey: "attendance.students",
    destinations: {
      school_admin: "/attendance-management/students",
      portal: "/attendance",
      mobile: "/(parent)/attendance",
    },
    fallback: {
      school_admin: "/notifications-communication/notifications",
      portal: "/notifications",
      mobile: "/notifications",
      platform_admin: "/dashboard",
    },
  },
  "fees.student-payment": {
    actionKey: "fees.student-payment",
    description: "Student fee payment",
    routeKey: "fees.student-payment",
    requiredParams: ["studentId"],
    supportedRoles: ["school_admin", "portal_parent", "portal_student"],
    permissionKey: "fees.collections",
    destinations: {
      school_admin: "/fee-management/collections",
      portal: "/fees",
      mobile: "/(parent)/fees",
    },
    fallback: {
      school_admin: "/notifications-communication/notifications",
      portal: "/notifications",
      mobile: "/notifications",
    },
  },
  "announcements.detail": {
    actionKey: "announcements.detail",
    description: "Announcement detail",
    routeKey: "announcements.detail",
    requiredParams: ["announcementId"],
    supportedRoles: [
      "platform_admin",
      "school_admin",
      "portal_teacher",
      "portal_student",
      "portal_parent",
    ],
    destinations: {
      platform_admin: "/sections/announcements",
      school_admin: "/notifications-communication/platform-announcements",
      portal: "/parent/announcements",
      mobile: "/announcements",
    },
    fallback: {
      platform_admin: "/dashboard",
      school_admin: "/notifications-communication/notifications",
      portal: "/notifications",
      mobile: "/notifications",
    },
  },
}

export function resolveNotificationActionKey(actionKey: string | null | undefined): NotificationRouteDefinition | null {
  if (!actionKey) {
    return null
  }
  if (actionKey.startsWith("http://") || actionKey.startsWith("https://") || actionKey.includes("://")) {
    return null
  }
  return notificationRouteRegistry[actionKey] ?? null
}

export function assertActionParams(
  definition: NotificationRouteDefinition,
  params: Record<string, unknown>,
): void {
  const missing = definition.requiredParams.filter((key) => {
    const value = params[key]
    return typeof value !== "string" || !value.trim()
  })
  if (missing.length > 0) {
    throw new Error(`Missing action parameters for ${definition.actionKey}: ${missing.join(", ")}`)
  }
}