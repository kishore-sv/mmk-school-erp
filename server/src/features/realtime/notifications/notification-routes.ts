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
    supportedRoles: ["school_admin", "portal_teacher", "portal_parent", "portal_student"],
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
  "attendance.teacher": {
    actionKey: "attendance.teacher",
    description: "Teacher own attendance",
    routeKey: "attendance.teacher",
    requiredParams: [],
    supportedRoles: ["portal_teacher"],
    destinations: {
      portal: "/teacher/attendance",
      mobile: "/(teacher)/attendance",
    },
    fallback: {
      portal: "/notifications",
      mobile: "/notifications",
    },
  },
  "timetable.view": {
    actionKey: "timetable.view",
    description: "Timetable week view",
    routeKey: "timetable.view",
    requiredParams: ["academicYearId", "date"],
    supportedRoles: ["school_admin", "portal_teacher", "portal_student", "portal_parent"],
    destinations: {
      school_admin: "/timetable-management",
      portal: "/timetable",
      mobile: "/(parent)/(tabs)/timetable",
    },
    fallback: {
      school_admin: "/timetable-management",
      portal: "/notifications",
      mobile: "/notifications",
    },
  },
  "chat.conversation": {
    actionKey: "chat.conversation",
    description: "Parent–teacher chat thread",
    routeKey: "chat.conversation",
    requiredParams: ["conversationId"],
    supportedRoles: ["portal_teacher", "portal_parent"],
    destinations: {
      portal: "/teacher/communication",
      mobile: "/(teacher)/communication",
    },
    fallback: {
      portal: "/teacher/communication",
      mobile: "/(teacher)/communication",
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
  "learning.homework.daily": {
    actionKey: "learning.homework.daily",
    description: "Diary and homework for a calendar day",
    routeKey: "learning.homework.daily",
    requiredParams: ["date"],
    supportedRoles: ["portal_student", "portal_parent"],
    destinations: {
      portal: "/student/diary-homework",
      mobile: "/(student)/diary-homework",
    },
    fallback: {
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
      portal: "/teacher/announcements",
      mobile: "/announcements",
    },
    fallback: {
      platform_admin: "/dashboard",
      school_admin: "/notifications-communication/notifications",
      portal: "/notifications",
      mobile: "/notifications",
    },
  },
  "examination.teacher.marks": {
    actionKey: "examination.teacher.marks",
    description: "Teacher marks entry queue",
    routeKey: "examination.teacher.marks",
    requiredParams: [],
    supportedRoles: ["portal_teacher"],
    destinations: {
      portal: "/teacher/marks",
      mobile: "/(teacher)/marks",
    },
    fallback: {
      portal: "/notifications",
      mobile: "/(teacher)/notifications",
    },
  },
  "examination.admin.marks_review": {
    actionKey: "examination.admin.marks_review",
    description: "School admin examination marks review",
    routeKey: "examination.admin.marks_review",
    requiredParams: ["examinationId"],
    supportedRoles: ["school_admin"],
    permissionKey: "examination.examinations",
    destinations: {
      school_admin: "/examination-assessment/examinations",
    },
    fallback: {
      school_admin: "/notifications-communication/notifications",
    },
  },
  "examination.portal.results": {
    actionKey: "examination.portal.results",
    description: "Student or parent examination results",
    routeKey: "examination.portal.results",
    requiredParams: ["examinationId"],
    supportedRoles: ["portal_student", "portal_parent"],
    destinations: {
      portal: "/student/exams",
      mobile: "/(student)/(tabs)/exams",
    },
    fallback: {
      portal: "/notifications",
      mobile: "/notifications",
    },
  },
  "examination.portal.timetable": {
    actionKey: "examination.portal.timetable",
    description: "Published exam timetable",
    routeKey: "examination.portal.timetable",
    requiredParams: ["examinationId"],
    supportedRoles: ["portal_student", "portal_parent"],
    destinations: {
      portal: "/student/exams",
      mobile: "/(student)/(tabs)/exams",
    },
    fallback: {
      portal: "/notifications",
      mobile: "/notifications",
    },
  },
  "examination.portal.hall_ticket": {
    actionKey: "examination.portal.hall_ticket",
    description: "Published exam hall ticket",
    routeKey: "examination.portal.hall_ticket",
    requiredParams: ["examinationId"],
    supportedRoles: ["portal_student", "portal_parent"],
    destinations: {
      portal: "/student/exams",
      mobile: "/(student)/(tabs)/exams",
    },
    fallback: {
      portal: "/notifications",
      mobile: "/notifications",
    },
  },
  "admission.applications": {
    actionKey: "admission.applications",
    description: "Admission applications workspace",
    routeKey: "admission.applications",
    requiredParams: ["applicationId"],
    supportedRoles: ["school_admin"],
    permissionKey: "admission.applications",
    destinations: {
      school_admin: "/admission-management/applications",
    },
    fallback: {
      school_admin: "/notifications-communication/notifications",
    },
  },
  "admission.enquiries": {
    actionKey: "admission.enquiries",
    description: "Admission enquiries workspace",
    routeKey: "admission.enquiries",
    requiredParams: ["enquiryId"],
    supportedRoles: ["school_admin"],
    permissionKey: "admission.enquiries",
    destinations: {
      school_admin: "/admission-management/enquiries",
    },
    fallback: {
      school_admin: "/notifications-communication/notifications",
    },
  },
  "admission.enrollment": {
    actionKey: "admission.enrollment",
    description: "Student enrollment from admissions",
    routeKey: "admission.enrollment",
    requiredParams: ["applicationId"],
    supportedRoles: ["school_admin"],
    permissionKey: "student.enrollment",
    destinations: {
      school_admin: "/student-management/enrollment",
    },
    fallback: {
      school_admin: "/notifications-communication/notifications",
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

const PORTAL_KIND_DESTINATIONS: Partial<Record<string, Partial<Record<RecipientKind, string>>>> = {
  "chat.conversation": {
    portal_teacher: "/teacher/communication",
    portal_parent: "/parent/communication",
  },
  "announcements.detail": {
    portal_teacher: "/teacher/announcements",
    portal_student: "/student/announcements",
    portal_parent: "/parent/announcements",
  },
  "learning.homework.daily": {
    portal_student: "/student/diary-homework",
    portal_parent: "/parent/diary-homework",
  },
  "attendance.student": {
    portal_teacher: "/teacher/attendance",
    portal_student: "/student/attendance",
    portal_parent: "/parent/attendance",
  },
  "timetable.view": {
    portal_teacher: "/teacher/timetable",
    portal_student: "/student/timetable",
    portal_parent: "/parent/timetable",
  },
  "examination.portal.results": {
    portal_student: "/student/exams",
    portal_parent: "/parent/exams",
  },
  "examination.portal.timetable": {
    portal_student: "/student/exams",
    portal_parent: "/parent/exams",
  },
  "examination.portal.hall_ticket": {
    portal_student: "/student/exams",
    portal_parent: "/parent/exams",
  },
}

const MOBILE_KIND_DESTINATIONS: Partial<Record<string, Partial<Record<RecipientKind, string>>>> = {
  "chat.conversation": {
    portal_teacher: "/(teacher)/communication",
    portal_parent: "/(parent)/communication",
  },
  "announcements.detail": {
    portal_teacher: "/(teacher)/announcements",
    portal_student: "/(student)/announcements",
    portal_parent: "/(parent)/announcements",
  },
  "learning.homework.daily": {
    portal_student: "/(student)/diary-homework",
    portal_parent: "/(parent)/diary-homework",
  },
  "attendance.student": {
    portal_student: "/(student)/(tabs)/attendance",
    portal_parent: "/(parent)/(tabs)/attendance",
  },
  "timetable.view": {
    portal_teacher: "/(teacher)/(tabs)/timetable",
    portal_student: "/(student)/(tabs)/timetable",
    portal_parent: "/(parent)/(tabs)/timetable",
  },
  "examination.portal.results": {
    portal_student: "/(student)/(tabs)/exams",
    portal_parent: "/(parent)/exams",
  },
  "examination.portal.timetable": {
    portal_student: "/(student)/(tabs)/exams",
    portal_parent: "/(parent)/exams",
  },
  "examination.portal.hall_ticket": {
    portal_student: "/(student)/(tabs)/exams",
    portal_parent: "/(parent)/exams",
  },
}

function notificationAppForRecipientKind(kind: RecipientKind): NotificationApp {
  if (kind === "platform_admin") {
    return "platform_admin"
  }
  if (kind === "school_admin") {
    return "school_admin"
  }
  if (kind === "portal_teacher" || kind === "portal_student" || kind === "portal_parent") {
    return "portal"
  }
  return "mobile"
}

function extraQueryForExaminationPortal(routeKey: string): Record<string, string> {
  if (routeKey === "examination.portal.timetable") {
    return { tab: "timetable" }
  }
  if (routeKey === "examination.portal.hall_ticket") {
    return { tab: "hall-ticket" }
  }
  if (routeKey === "examination.portal.results") {
    return { tab: "results" }
  }
  return {}
}

function appendRequiredQueryParams(path: string, definition: NotificationRouteDefinition, params: Record<string, unknown>) {
  const query = new URLSearchParams()
  for (const key of definition.requiredParams) {
    const value = params[key]
    if (typeof value === "string" && value.trim()) {
      query.set(key, value.trim())
    }
  }
  for (const [key, value] of Object.entries(extraQueryForExaminationPortal(definition.routeKey))) {
    query.set(key, value)
  }
  const suffix = query.toString()
  return suffix ? `${path}?${suffix}` : path
}

/**
 * Resolves an in-app navigation path for a notification action using the central registry.
 * Portal paths are chosen from the authenticated recipient kind (teacher/student/parent).
 */
/** Expo Router path for native push tap / cold-start deep links. */
export function resolveMobileNotificationDestination(input: {
  actionKey: string | null | undefined
  recipientKind: RecipientKind
  actionParams?: Record<string, unknown> | null
}): string | null {
  const definition = resolveNotificationActionKey(input.actionKey)
  if (!definition) {
    return null
  }
  const params = input.actionParams ?? {}
  const path =
    MOBILE_KIND_DESTINATIONS[definition.routeKey]?.[input.recipientKind] ??
    definition.destinations.mobile ??
    definition.fallback.mobile ??
    null
  if (!path) {
    return null
  }
  try {
    assertActionParams(definition, params)
    return appendRequiredQueryParams(path, definition, params)
  } catch {
    return appendRequiredQueryParams(path, definition, {})
  }
}

export function resolveNotificationDestination(input: {
  actionKey: string | null | undefined
  recipientKind: RecipientKind
  actionParams?: Record<string, unknown> | null
}): string | null {
  const definition = resolveNotificationActionKey(input.actionKey)
  if (!definition) {
    return null
  }
  const app = notificationAppForRecipientKind(input.recipientKind)
  const params = input.actionParams ?? {}
  let path =
    (app === "portal" ? PORTAL_KIND_DESTINATIONS[definition.routeKey]?.[input.recipientKind] : undefined) ??
    (app === "mobile" ? MOBILE_KIND_DESTINATIONS[definition.routeKey]?.[input.recipientKind] : undefined) ??
    definition.destinations[app] ??
    definition.fallback[app] ??
    null
  if (!path) {
    return null
  }
  try {
    assertActionParams(definition, params)
    return appendRequiredQueryParams(path, definition, params)
  } catch {
    return appendRequiredQueryParams(path, definition, {})
  }
}