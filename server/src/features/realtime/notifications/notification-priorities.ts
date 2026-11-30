export const notificationPriorities = ["critical", "high", "normal", "low"] as const

export type NotificationPriority = (typeof notificationPriorities)[number]

export const notificationPriorityRank: Record<NotificationPriority, number> = {
  critical: 1,
  high: 2,
  normal: 3,
  low: 4,
}