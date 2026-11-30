/**
 * Outbox worker contract (Phase B). Phase A API code must not set outbox status to `completed`.
 *
 * Claim pattern (idempotent):
 *   UPDATE notification_outbox
 *   SET status = 'processing', attempt_count = attempt_count + 1
 *   WHERE id = $id AND status IN ('pending', 'failed')
 *   RETURNING *
 *
 * Complete only after channel delivery succeeds (or skip when notification_deliveries already `sent`):
 *   UPDATE notification_outbox SET status = 'completed', processed_at = now() WHERE id = $id
 *
 * Phase B: Server outbox runner (`outbox-runner.ts`) claims pending rows, performs delivery,
 * and sets `completed` only after success. Inline compat (`NOTIFICATION_INLINE_DELIVERY`) may
 * pre-emit or pre-enqueue; the runner checks delivery rows / push jobs and skips duplicate work.
 */

export const NotificationOutboxEventTypes = {
  inAppDeliver: "notification.in_app.deliver",
  pushEnqueue: "notification.push.enqueue",
} as const