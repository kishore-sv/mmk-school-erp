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
 * Inline compat (Phase A): persistAndDeliverNotification may emit Socket.IO and enqueue push jobs,
 * and updates notification_deliveries only. Outbox rows stay `pending` for the worker to claim,
 * inspect delivery rows, and complete without duplicate work.
 */

export const NotificationOutboxEventTypes = {
  inAppDeliver: "notification.in_app.deliver",
  pushEnqueue: "notification.push.enqueue",
} as const