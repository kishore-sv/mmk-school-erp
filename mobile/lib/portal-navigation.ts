import type { PortalRole } from "../types/portal"

export function homeRouteForRole(role: PortalRole): string {
  if (role === "teacher") return "/(teacher)/(tabs)"
  if (role === "student") return "/(student)/(tabs)"
  return "/(parent)/(tabs)"
}

export const REQUIRED_PASSWORD_CHANGE_ROUTE = "/account/password"