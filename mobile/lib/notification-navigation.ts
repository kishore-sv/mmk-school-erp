import type { NotificationDto } from "../services/realtime/protocol"
import type { PortalRole } from "../types/portal"

function actionParams(item: NotificationDto): Record<string, unknown> {
  const raw = item.metadata?.actionParams
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
}

function actionKey(item: NotificationDto): string | null {
  if (item.actionKey) return item.actionKey
  const raw = item.metadata?.actionKey
  return typeof raw === "string" ? raw : null
}

/** Maps portal notification targets to Expo Router paths for the signed-in role. */
export function notificationActionHref(item: NotificationDto, role: PortalRole): string | null {
  const href = item.metadata?.actionHref
  if (typeof href === "string" && href.startsWith("/(")) {
    return href
  }

  const key = actionKey(item)
  const params = actionParams(item)

  if (key === "announcements.detail") {
    const announcementId = typeof params.announcementId === "string" ? params.announcementId.trim() : ""
    if (announcementId) {
      if (role === "teacher") return `/(teacher)/announcements?announcementId=${encodeURIComponent(announcementId)}`
      if (role === "student") return `/(student)/announcements?announcementId=${encodeURIComponent(announcementId)}`
      if (role === "parent") return `/(parent)/announcements?announcementId=${encodeURIComponent(announcementId)}`
    }
  }

  if (key === "chat.conversation") {
    const conversationId = typeof params.conversationId === "string" ? params.conversationId.trim() : ""
    if (conversationId) {
      if (role === "teacher") return `/(teacher)/communication/${conversationId}`
      if (role === "parent") return `/(parent)/communication/${conversationId}`
    }
  }

  if (typeof href !== "string" || !href.startsWith("/")) {
    return null
  }

  const [path, query] = href.split("?")

  const portalToMobile: Record<string, string | undefined> = {
    "/parent/fees": "/(parent)/(tabs)/fees",
    "/parent/attendance": "/(parent)/(tabs)/attendance",
    "/parent/timetable": "/(parent)/(tabs)/timetable",
    "/parent/profile": "/(parent)/profile",
    "/parent/notifications": "/(parent)/notifications",
    "/parent/communication": "/(parent)/communication",
    "/student/fees": "/(parent)/(tabs)/fees",
    "/student/notifications": "/(student)/notifications",
    "/student/timetable": "/(student)/(tabs)/timetable",
    "/student/attendance": "/(student)/(tabs)/attendance",
    "/student/profile": "/(student)/profile",
    "/student/calendar": "/(student)/calendar",
    "/teacher/communication": "/(teacher)/communication",
    "/teacher/announcements": "/(teacher)/announcements",
    "/student/announcements": "/(student)/announcements",
    "/parent/announcements": "/(parent)/announcements",
    "/fees": role === "parent" ? "/(parent)/(tabs)/fees" : undefined,
    "/attendance":
      role === "parent"
        ? "/(parent)/(tabs)/attendance"
        : role === "student"
          ? "/(student)/(tabs)/attendance"
          : undefined,
    "/notifications":
      role === "parent" ? "/(parent)/notifications" : role === "student" ? "/(student)/notifications" : undefined,
  }

  let mobilePath = portalToMobile[path ?? ""]
  if (!mobilePath) {
    return null
  }

  if (mobilePath.endsWith("/communication") && query) {
    const conversationId = new URLSearchParams(query).get("conversationId")
    if (conversationId) {
      mobilePath = `${mobilePath}/${conversationId}`
    }
  } else if (query) {
    mobilePath = `${mobilePath}?${query}`
  }

  return mobilePath
}