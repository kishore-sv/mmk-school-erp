export function formatNotificationBadgeCount(count: number): string {
  if (count <= 0) return ""
  if (count > 99) return "99+"
  return String(count)
}

export function notificationBadgeLabel(count: number): string | null {
  if (count <= 0) return null
  return formatNotificationBadgeCount(count)
}