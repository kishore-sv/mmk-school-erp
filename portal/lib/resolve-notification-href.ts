import type { NotificationDto } from "@/lib/realtime/protocol"

function portalRoleFromPath(pathname: string): "parent" | "student" | "teacher" | null {
  const role = pathname.split("/").filter(Boolean)[0]
  if (role === "parent" || role === "student" || role === "teacher") {
    return role
  }
  return null
}

function examinationTabForActionKey(actionKey: string | null | undefined): string | null {
  if (actionKey === "examination.portal.timetable") {
    return "timetable"
  }
  if (actionKey === "examination.portal.hall_ticket") {
    return "hall-ticket"
  }
  if (actionKey === "examination.portal.results") {
    return "results"
  }
  return null
}

/** Normalizes server `actionHref` for the signed-in portal role (fixes legacy parent → student paths). */
export function resolvePortalNotificationHref(item: NotificationDto, pathname: string): string | null {
  const raw = item.metadata?.actionHref
  if (typeof raw !== "string" || !raw.startsWith("/")) {
    return null
  }

  const role = portalRoleFromPath(pathname)
  if (!role) {
    return raw
  }

  let href = raw
  if (role === "parent" && href.startsWith("/student/")) {
    href = href.replace(/^\/student\//, "/parent/")
  }

  const actionKey =
    (typeof item.actionKey === "string" ? item.actionKey : null) ??
    (typeof item.metadata?.actionKey === "string" ? item.metadata.actionKey : null)
  const examTab = examinationTabForActionKey(actionKey)

  if (examTab && (href.startsWith("/parent/exams") || href.startsWith("/student/exams"))) {
    const [path, query = ""] = href.split("?")
    const params = new URLSearchParams(query)
    if (!params.get("tab")) {
      params.set("tab", examTab)
    }
    const suffix = params.toString()
    return suffix ? `${path}?${suffix}` : path
  }

  if (role === "parent" && (href === "/parent" || href.startsWith("/parent?"))) {
    const query = href.includes("?") ? href.slice(href.indexOf("?") + 1) : ""
    const params = new URLSearchParams(query)
    if (examTab) {
      params.set("tab", examTab)
    }
    const suffix = params.toString()
    return suffix ? `/parent/exams?${suffix}` : "/parent/exams"
  }

  return href
}