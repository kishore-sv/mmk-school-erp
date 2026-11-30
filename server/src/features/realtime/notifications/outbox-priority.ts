import type { NotificationPriority } from "./notification-priorities"

/** Lower score = higher priority (matches email worker rank × 1e15 + availableAt pattern). */
export const OUTBOX_PRIORITY_RANK: Record<NotificationPriority, number> = {
  critical: 1,
  high: 2,
  normal: 3,
  low: 4,
}

export function outboxPriorityOrderSql(): string {
  return `CASE priority
    WHEN 'critical' THEN 1
    WHEN 'high' THEN 2
    WHEN 'normal' THEN 3
    WHEN 'low' THEN 4
    ELSE 5
  END`
}