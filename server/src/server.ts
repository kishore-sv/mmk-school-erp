import { createApp } from "./app"
import { env } from "./config"
import { initRealtime, shutdownRealtime } from "./realtime"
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

const server = app.listen(env.PORT, "127.0.0.1", async () => {
  log("info", "server listening", { port: env.PORT })
  try {
    await initRealtime(server)
    startNotificationOutboxRunner()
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
