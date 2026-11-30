import type { NotificationPriority } from "../features/realtime/notifications/notification-priorities"

/** Lower rank = higher priority (matches outbox claim ordering). */
const RANK: Record<NotificationPriority, number> = {
  critical: 1,
  high: 2,
  normal: 3,
  low: 4,
}

/**
 * Redis ZSET score for `mmk:push:ready`.
 * Lower score is processed first (ZPOPMIN).
 *
 * score = rank × 10^15 + availableAtMs
 *
 * Same priority → FIFO by availableAtMs. Higher priority → lower rank → lower score.
 * Delayed retries use a future availableAtMs so they stay behind immediately eligible work
 * at the same priority.
 *
 * Legacy enqueue scores were plain `Date.now()` (≪ 10^14) and drain before priority-aware jobs.
 */
export function pushQueueScore(priority: NotificationPriority, availableAtMs: number): number {
  return RANK[priority] * 1e15 + availableAtMs
}

export function pushQueuePriorityRank(priority: NotificationPriority): number {
  return RANK[priority]
}

export const PUSH_QUEUE_LEGACY_SCORE_MAX = 1e14