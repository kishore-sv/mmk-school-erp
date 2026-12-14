import { createApp } from "./app"
import { env } from "./config"
import { initRealtime, shutdownRealtime } from "./realtime"
import { startAnnouncementScheduler, stopAnnouncementScheduler } from "./features/announcements/announcement-scheduler"
import {
  startNotificationOutboxRunner,
  stopNotificationOutboxRunner,
} from "./features/realtime/notifications/outbox-runner"
import { createStorageProvider } from "./storage"
import { log } from "./utils/logger"

if (env.NODE_ENV !== "production") {
  await createStorageProvider(env).configureDevCors?.().catch(() => undefined)
}

const app = createApp()

const listenHost = env.NODE_ENV === "production" ? "127.0.0.1" : "0.0.0.0"
const server = app.listen(env.PORT, listenHost, async () => {
  log("info", "server listening", {
    host: listenHost,
    port: env.PORT,
    schoolPortalPublicBaseDomain:
      process.env.SCHOOL_PORTAL_PUBLIC_BASE_DOMAIN?.trim() ||
      env.SCHOOL_PORTAL_PUBLIC_BASE_DOMAIN ||
      null,
  })
  try {
    await initRealtime(server)
    startNotificationOutboxRunner()
    startAnnouncementScheduler()
  } catch (error) {
    log("error", "realtime initialization failed", {
      error: error instanceof Error ? error.message : "unknown",
    })
    if (env.NODE_ENV === "production") {
      process.exit(1)
    }
  }
})

async function shutdown(signal: string) {
  log("info", "server shutting down", { signal })
  stopAnnouncementScheduler()
  await stopNotificationOutboxRunner()
  await shutdownRealtime().catch(() => undefined)
  server.close(() => {
    process.exit(0)
  })
}

process.on("SIGINT", () => {
  void shutdown("SIGINT")
})

process.on("SIGTERM", () => {
  void shutdown("SIGTERM")
})
