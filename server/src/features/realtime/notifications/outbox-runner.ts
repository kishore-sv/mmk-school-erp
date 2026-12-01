import { env } from "../../../config"
import { log } from "../../../utils/logger"
import { claimNextOutboxRow, failOutboxRow, recoverStaleOutboxClaims } from "./outbox-claim"
import { inAppOutboxEventType, processInAppOutboxRow } from "./process-in-app-outbox"
import { pushOutboxEventType, processPushEnqueueOutboxRow } from "./process-push-outbox"

let started = false
let stopping = false
let wakeWaiters: Array<() => void> = []

export function wakeNotificationOutboxRunner(): void {
  if (!env.NOTIFICATION_OUTBOX_ENABLED) {
    return
  }
  const pending = wakeWaiters
  wakeWaiters = []
  for (const wake of pending) {
    wake()
  }
}

function waitForOutboxWake(pollMs: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const index = wakeWaiters.indexOf(wake)
      if (index >= 0) {
        wakeWaiters.splice(index, 1)
      }
      resolve()
    }, pollMs)
    const wake = () => {
      clearTimeout(timer)
      resolve()
    }
    wakeWaiters.push(wake)
  })
}

async function processEventType(eventType: string, handler: (row: Awaited<ReturnType<typeof claimNextOutboxRow>> & object) => Promise<void>) {
  await recoverStaleOutboxClaims(eventType)
  const row = await claimNextOutboxRow(eventType)
  if (!row) {
    return false
  }
  try {
    await handler(row)
    log("info", "notification outbox processed", { outboxId: row.id, eventType })
    return true
  } catch (error) {
    const message = error instanceof Error ? error.message : "outbox processing failed"
    await failOutboxRow({
      id: row.id,
      error: message,
      attemptCount: row.attemptCount,
      dead: row.attemptCount >= env.NOTIFICATION_OUTBOX_MAX_ATTEMPTS,
    })
    log("warn", "notification outbox failed", { outboxId: row.id, eventType, message })
    return true
  }
}

export function startNotificationOutboxRunner(): void {
  if (!env.NOTIFICATION_OUTBOX_ENABLED || started) {
    return
  }
  started = true
  const concurrency = env.NOTIFICATION_OUTBOX_CONCURRENCY
  const pollMs = env.NOTIFICATION_OUTBOX_POLL_MS

  const loops = Array.from({ length: concurrency }, async () => {
    while (!stopping) {
      const workedInApp = await processEventType(inAppOutboxEventType, processInAppOutboxRow)
      const workedPush = await processEventType(pushOutboxEventType, processPushEnqueueOutboxRow)
      if (!workedInApp && !workedPush) {
        await waitForOutboxWake(pollMs)
      }
    }
  })
  void Promise.all(loops)
  log("info", "notification outbox runner started", { concurrency, pollMs })
}

export async function stopNotificationOutboxRunner(): Promise<void> {
  stopping = true
}