export type EmailJobStatus =
  | "queued"
  | "processing"
  | "previewed"
  | "sent"
  | "delivered"
  | "failed"
  | "dead"
  | "bounced"
  | "complained"

const TERMINAL: ReadonlySet<EmailJobStatus> = new Set([
  "dead",
  "failed",
  "bounced",
  "complained",
  "delivered",
])

/** Higher rank = later in the delivery lifecycle. */
const RANK: Record<EmailJobStatus, number> = {
  queued: 0,
  processing: 1,
  previewed: 2,
  sent: 3,
  delivered: 4,
  failed: 5,
  dead: 5,
  bounced: 6,
  complained: 6,
}

export function resendEventToStatus(eventType: string): EmailJobStatus | null {
  switch (eventType) {
    case "email.sent":
      return "sent"
    case "email.delivered":
      return "delivered"
    case "email.bounced":
      return "bounced"
    case "email.complained":
      return "complained"
    case "email.failed":
      return "failed"
    case "email.delivery_delayed":
      return null
    default:
      return null
  }
}

export function shouldApplyEmailStatusUpdate(current: EmailJobStatus, next: EmailJobStatus): boolean {
  if (current === next) {
    return true
  }
  if (TERMINAL.has(current) && RANK[next] < RANK[current]) {
    return false
  }
  if (RANK[next] < RANK[current]) {
    return false
  }
  return true
}