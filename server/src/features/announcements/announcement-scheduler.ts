import { env } from "../../config"
import { log } from "../../utils/logger"
import { processDueScheduledAnnouncements } from "./announcement-publish.service"

let started = false
let stopping = false
let timer: ReturnType<typeof setInterval> | undefined

export function startAnnouncementScheduler(): void {
  if (started || env.NODE_ENV === "test") {
    return
  }
  started = true
  const pollMs = Number(process.env.ANNOUNCEMENT_SCHEDULER_POLL_MS ?? 60_000)
  timer = setInterval(() => {
    if (stopping) {
      return
    }
    void processDueScheduledAnnouncements()
      .then((count) => {
        if (count > 0) {
          log("info", "scheduled announcements published", { count })
        }
      })
      .catch((error) => {
        log("warn", "announcement scheduler failed", {
          error: error instanceof Error ? error.message : "unknown",
        })
      })
  }, pollMs)
  log("info", "announcement scheduler started", { pollMs })
}

export function stopAnnouncementScheduler(): void {
  stopping = true
  if (timer) {
    clearInterval(timer)
  }
}