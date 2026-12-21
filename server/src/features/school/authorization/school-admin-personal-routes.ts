/** Paths any authenticated school admin may use for their own session data (not school-wide configuration). */

export function schoolAdminPersonalRouteAllowed(path: string, method: string): boolean {
  const normalized = (path.split("?")[0] ?? path).replace(/\/+$/, "") || "/"
  const verb = method.toUpperCase()

  if (verb === "GET" || verb === "HEAD") {
    if (normalized === "/realtime/notifications") {
      return true
    }
    if (normalized === "/realtime/notifications/unread-count") {
      return true
    }
    return false
  }

  if (verb === "PATCH" && /^\/realtime\/notifications\/[^/]+\/read$/.test(normalized)) {
    return true
  }
  if (verb === "POST" && normalized === "/realtime/notifications/read-all") {
    return true
  }

  return false
}