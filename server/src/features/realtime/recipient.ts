import type { SocketPrincipal } from "../../realtime/socket-types"

export type RecipientKind =
  | "platform_admin"
  | "school_admin"
  | "portal_teacher"
  | "portal_student"
  | "portal_parent"

export function recipientKindForPrincipal(principal: SocketPrincipal): RecipientKind | null {
  if (principal.app === "platform_admin") {
    return "platform_admin"
  }
  if (principal.app === "school_admin") {
    return "school_admin"
  }
  if (principal.portalRole === "teacher") {
    return "portal_teacher"
  }
  if (principal.portalRole === "student") {
    return "portal_student"
  }
  if (principal.portalRole === "parent") {
    return "portal_parent"
  }
  return null
}