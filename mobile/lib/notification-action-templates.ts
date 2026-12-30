import { homeRouteForRole } from "./portal-navigation"
import { isFeatureTabRoute, mobileRouteEnabled } from "./school-features"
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
      return examinationPortalExamsHref({ params, role, tab: "results" })
    },
  },
  "examination.portal.timetable": {
    resolveHref({ params, role }) {
      return examinationPortalExamsHref({ params, role, tab: "timetable" })
    },
  },
  "examination.portal.hall_ticket": {
    resolveHref({ params, role }) {
      return examinationPortalExamsHref({ params, role, tab: "hall-ticket" })
    },
  },
  "learning.homework.daily": {
    resolveHref({ params, role }) {
      const date = typeof params.date === "string" ? params.date.trim() : ""
      const query = date ? `?date=${encodeURIComponent(date)}` : ""
      if (role === "student") return `/(student)/diary-homework${query}`
      if (role === "parent") return `/(parent)/diary-homework${query}`
      return null
    },
  },
}

function examinationPortalExamsHref(input: {
  params: Record<string, unknown>
  role: PortalRole
  tab: "results" | "timetable" | "hall-ticket"
}): string | null {
  const examinationId = typeof input.params.examinationId === "string" ? input.params.examinationId.trim() : ""
  const query = new URLSearchParams()
  query.set("tab", input.tab)
  if (examinationId) {
    query.set("examinationId", examinationId)
  }
  const suffix = `?${query.toString()}`
  if (input.role === "student") return `/(student)/(tabs)/exams${suffix}`
  if (input.role === "parent") return `/(parent)/exams${suffix}`
  return null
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
  "/student/diary-homework": "/(student)/diary-homework",
  "/parent/diary-homework": "/(parent)/diary-homework",
}

function mapPortalActionHref(portalActionHref: string, role: PortalRole): string | null {
  if (portalActionHref.startsWith("/(")) {
    return portalActionHref
  }
  if (!portalActionHref.startsWith("/")) {
    return null
  }

  if (role === "parent" && (portalActionHref === "/parent" || portalActionHref.startsWith("/parent?"))) {
    const query = portalActionHref.includes("?") ? portalActionHref.slice(portalActionHref.indexOf("?") + 1) : ""
    const params = new URLSearchParams(query)
    if (!params.get("tab")) {
      params.set("tab", "timetable")
    }
    return `/(parent)/exams?${params.toString()}`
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

function gateNotificationHref(href: string | null, role: PortalRole): string | null {
  if (!href) {
    return null
  }
  if (isFeatureTabRoute(href, role) || mobileRouteEnabled(href, role, { ready: true })) {
    return href
  }
  return homeRouteForRole(role)
}

export function resolveNotificationActionHref(ctx: NotificationActionContext): string | null {
  const template = notificationActionTemplates[ctx.actionKey]
  if (template) {
    const href = template.resolveHref(ctx)
    if (href) {
      return gateNotificationHref(href, ctx.role)
    }
  }
  if (typeof ctx.portalActionHref === "string") {
    return gateNotificationHref(mapPortalActionHref(ctx.portalActionHref, ctx.role), ctx.role)
  }
  return null
}