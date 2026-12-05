import type { PortalRole } from "../types/portal"

export type NotificationActionContext = {
  actionKey: string
  params: Record<string, unknown>
  role: PortalRole
  /** Server-resolved portal path from `metadata.actionHref` (web parity). */
  portalActionHref?: string | null
}

export type NotificationActionTemplate = {
  /** Resolve an Expo Router href for this action key, or null when not applicable to the role. */
  resolveHref: (ctx: NotificationActionContext) => string | null
}

/**
 * Mobile deep-link templates keyed by server `notification-routes` action keys.
 * Add a new entry here when a notification type gets a new destination (e.g. hour suspended).
 */
export const notificationActionTemplates: Record<string, NotificationActionTemplate> = {
  "announcements.detail": {
    resolveHref({ params, role }) {
      const announcementId =
        typeof params.announcementId === "string" ? params.announcementId.trim() : ""
      if (!announcementId) {
        return null
      }
      const query = `announcementId=${encodeURIComponent(announcementId)}`
      if (role === "teacher") return `/(teacher)/announcements?${query}`
      if (role === "student") return `/(student)/announcements?${query}`
      if (role === "parent") return `/(parent)/announcements?${query}`
      return null
    },
  },
  "chat.conversation": {
    resolveHref({ params, role }) {
      const conversationId =
        typeof params.conversationId === "string" ? params.conversationId.trim() : ""
      if (!conversationId) {
        return null
      }
      if (role === "teacher") return `/(teacher)/communication/${conversationId}`
      if (role === "parent") return `/(parent)/communication/${conversationId}`
      return null
    },
  },
  "attendance.student": {
    resolveHref({ role }) {
      if (role === "parent") return "/(parent)/(tabs)/attendance"
      if (role === "student") return "/(student)/(tabs)/attendance"
      return null
    },
  },
  "fees.student-payment": {
    resolveHref({ role }) {
      if (role === "parent") return "/(parent)/(tabs)/fees"
      if (role === "student") return "/(student)/(tabs)/fees"
      return null
    },
  },
  "examination.teacher.marks": {
    resolveHref({ role }) {
      if (role === "teacher") return "/(teacher)/marks"
      return null
    },
  },
  "examination.portal.results": {
    resolveHref({ params, role }) {
      const examinationId = typeof params.examinationId === "string" ? params.examinationId.trim() : ""
      const query = examinationId ? `?examinationId=${encodeURIComponent(examinationId)}` : ""
      if (role === "student") return `/(student)/(tabs)/exams${query}`
      if (role === "parent") return `/(parent)/exams${query}`
      return null
    },
  },
}

const PORTAL_PATH_TO_MOBILE: Record<string, string | undefined> = {
  "/parent/fees": "/(parent)/(tabs)/fees",
  "/parent/attendance": "/(parent)/(tabs)/attendance",
  "/parent/timetable": "/(parent)/(tabs)/timetable",
  "/parent/profile": "/(parent)/profile",
  "/parent/notifications": "/(parent)/notifications",
  "/parent/communication": "/(parent)/communication",
  "/parent/announcements": "/(parent)/announcements",
  "/parent/calendar": "/(parent)/calendar",
  "/student/fees": "/(student)/(tabs)/fees",
  "/student/notifications": "/(student)/notifications",
  "/student/timetable": "/(student)/(tabs)/timetable",
  "/student/attendance": "/(student)/(tabs)/attendance",
  "/student/profile": "/(student)/profile",
  "/student/calendar": "/(student)/calendar",
  "/student/announcements": "/(student)/announcements",
  "/teacher/communication": "/(teacher)/communication",
  "/teacher/announcements": "/(teacher)/announcements",
  "/teacher/calendar": "/(teacher)/calendar",
  "/teacher/notifications": "/(teacher)/notifications",
  "/teacher/marks": "/(teacher)/marks",
  "/student/exams": "/(student)/(tabs)/exams",
  "/parent/exams": "/(parent)/exams",
}

function mapPortalActionHref(portalActionHref: string, role: PortalRole): string | null {
  if (portalActionHref.startsWith("/(")) {
    return portalActionHref
  }
  if (!portalActionHref.startsWith("/")) {
    return null
  }

  const [path, query] = portalActionHref.split("?")
  let mobilePath = PORTAL_PATH_TO_MOBILE[path ?? ""]

  if (!mobilePath) {
    if (path === "/fees" && role === "parent") mobilePath = "/(parent)/(tabs)/fees"
    if (path === "/attendance") {
      if (role === "parent") mobilePath = "/(parent)/(tabs)/attendance"
      if (role === "student") mobilePath = "/(student)/(tabs)/attendance"
    }
    if (path === "/notifications") {
      if (role === "parent") mobilePath = "/(parent)/notifications"
      if (role === "student") mobilePath = "/(student)/notifications"
      if (role === "teacher") mobilePath = "/(teacher)/notifications"
    }
  }

  if (!mobilePath) {
    return null
  }

  if (mobilePath.endsWith("/communication") && query) {
    const conversationId = new URLSearchParams(query).get("conversationId")
    if (conversationId) {
      return `${mobilePath}/${conversationId}`
    }
  }
  if (query) {
    return `${mobilePath}?${query}`
  }
  return mobilePath
}

export function resolveNotificationActionHref(ctx: NotificationActionContext): string | null {
  const template = notificationActionTemplates[ctx.actionKey]
  if (template) {
    const href = template.resolveHref(ctx)
    if (href) {
      return href
    }
  }
  if (typeof ctx.portalActionHref === "string") {
    return mapPortalActionHref(ctx.portalActionHref, ctx.role)
  }
  return null
}