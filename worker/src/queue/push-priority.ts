export type PushNotificationPriority = "critical" | "high" | "normal" | "low"

const RANK: Record<PushNotificationPriority, number> = {
  critical: 1,
  high: 2,
  normal: 3,
  low: 4,
}

/** Must stay in sync with server `pushQueueScore` (see docs/notifications/phase-b-delivery.md). */
export function pushQueueScore(priority: PushNotificationPriority, availableAtMs: number): number {
  return RANK[priority] * 1e15 + availableAtMs
}