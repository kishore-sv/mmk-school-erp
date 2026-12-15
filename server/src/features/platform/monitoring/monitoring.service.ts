import { desc, inArray, sql } from "drizzle-orm"

import { env } from "../../../config"
import { checkDatabase, getDb } from "../../../db"
import { emailJobs, notificationOutbox, pushDeliveryJobs } from "../../../db/schema"
import { getRedisQueueDepths } from "../../../queue/redis-queue-metrics"
import { pingQueue } from "../../../queue/email-queue"
import { getWorkerHeartbeatStatus } from "../../../queue/worker-heartbeat"
import { createStorageProvider } from "../../../storage"

function countsByStatus(rows: Array<{ status: string; count: number }>) {
  const map: Record<string, number> = {}
  for (const row of rows) {
    map[row.status] = row.count
  }
  return map
}

export async function getSystemHealth() {
  const checkedAt = new Date().toISOString()
  const [postgres, storage, redis, worker] = await Promise.all([
    checkDatabase(),
    createStorageProvider(env).checkAvailability(),
    pingQueue(),
    getWorkerHeartbeatStatus(),
  ])
  const email = Boolean(redis && worker.status === "ready")
  const status = postgres && storage && redis && email ? "ok" : "degraded"
  return {
    status,
    checkedAt,
    dependencies: {
      postgres: postgres ? "up" : "down",
      storage: storage ? "up" : "down",
      redis: redis ? "up" : "down",
      email: email ? "up" : "down",
    },
    worker: {
      status: worker.status,
      readyAt: worker.readyAt,
      lastBeatAt: worker.lastBeatAt,
      emailProvider: worker.emailProvider,
      pushProvider: worker.pushProvider,
    },
  }
}

export async function getQueueMonitoring() {
  const db = getDb()
  const checkedAt = new Date().toISOString()

  const [emailStatusRows, pushStatusRows, outboxStatusRows, redisDepths, recentEmailFailures, recentPushFailures] =
    await Promise.all([
      db
        .select({
          status: emailJobs.status,
          count: sql<number>`count(*)::int`,
        })
        .from(emailJobs)
        .groupBy(emailJobs.status),
      db
        .select({
          status: pushDeliveryJobs.status,
          count: sql<number>`count(*)::int`,
        })
        .from(pushDeliveryJobs)
        .groupBy(pushDeliveryJobs.status),
      db
        .select({
          status: notificationOutbox.status,
          count: sql<number>`count(*)::int`,
        })
        .from(notificationOutbox)
        .groupBy(notificationOutbox.status),
      getRedisQueueDepths(),
      db
        .select({
          id: emailJobs.id,
          kind: sql<string>`'email'`,
          jobType: emailJobs.jobType,
          status: emailJobs.status,
          lastError: emailJobs.lastError,
          updatedAt: emailJobs.updatedAt,
        })
        .from(emailJobs)
        .where(inArray(emailJobs.status, ["failed", "dead"]))
        .orderBy(desc(emailJobs.updatedAt))
        .limit(12),
      db
        .select({
          id: pushDeliveryJobs.id,
          kind: sql<string>`'push'`,
          jobType: sql<string | null>`null`,
          status: pushDeliveryJobs.status,
          lastError: pushDeliveryJobs.lastError,
          updatedAt: pushDeliveryJobs.updatedAt,
        })
        .from(pushDeliveryJobs)
        .where(inArray(pushDeliveryJobs.status, ["failed", "dead"]))
        .orderBy(desc(pushDeliveryJobs.updatedAt))
        .limit(12),
    ])

  const recentFailures = [...recentEmailFailures, ...recentPushFailures]
    .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime())
    .slice(0, 15)
    .map((row) => ({
      id: row.id,
      kind: row.kind,
      jobType: row.jobType,
      status: row.status,
      lastError: row.lastError,
      updatedAt: row.updatedAt.toISOString(),
    }))

  return {
    checkedAt,
    postgres: {
      email: countsByStatus(emailStatusRows),
      push: countsByStatus(pushStatusRows),
      notificationOutbox: countsByStatus(outboxStatusRows),
    },
    redis: redisDepths,
    recentFailures,
  }
}