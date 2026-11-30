#!/usr/bin/env bun
/**
 * Staging readiness probe — never prints secret values.
 */

import { RedisClient } from "bun"
import { resolveFcmCredentials } from "../../server/src/config/fcm-env"

type CheckStatus = "configured" | "missing" | "unreachable" | "not_applicable"

type CheckRow = {
  name: string
  status: CheckStatus
  detail: string
}

function envPresent(key: string): boolean {
  const value = process.env[key]?.trim() ?? ""
  return value.length > 0
}

async function main(): Promise<void> {
  const rows: CheckRow[] = []
  const role = process.env.MMK_ROLE?.trim() || "unknown"
  rows.push({
    name: "MMK_ROLE (api|worker)",
    status: role === "api" || role === "worker" ? "configured" : "missing",
    detail: role === "unknown" ? "Set MMK_ROLE=api or worker for instance identification" : role,
  })

  const postgresUrl = process.env.POSTGRES_URL?.trim() ?? ""
  if (!postgresUrl) {
    rows.push({ name: "POSTGRES_URL", status: "missing", detail: "Not set" })
  } else {
    try {
      const { SQL } = await import("bun")
      const sql = new SQL(postgresUrl)
      await sql`select 1`
      sql.close()
      rows.push({ name: "PostgreSQL", status: "configured", detail: "Connectivity OK" })
    } catch (error) {
      rows.push({
        name: "PostgreSQL",
        status: "unreachable",
        detail: error instanceof Error ? error.message : "Connection failed",
      })
    }
  }

  const redisUrl = process.env.REDIS_URL?.trim() || "redis://127.0.0.1:6379"
  if (!envPresent("REDIS_URL")) {
    rows.push({ name: "REDIS_URL", status: "missing", detail: "Using default redis://127.0.0.1:6379" })
  }
  try {
    const redis = new RedisClient(redisUrl)
    const pong = await redis.ping()
    redis.close()
    rows.push({
      name: "Redis",
      status: pong === "PONG" ? "configured" : "unreachable",
      detail: pong === "PONG" ? "PING OK" : "Unexpected PING response",
    })
  } catch (error) {
    rows.push({
      name: "Redis",
      status: "unreachable",
      detail: error instanceof Error ? error.message : "Connection failed",
    })
  }

  const requiredApi = [
    "NOTIFICATION_OUTBOX_ENABLED",
    "NOTIFICATION_DELIVERY_ACK_TIMEOUT_MS",
    "PLATFORM_ACCESS_TOKEN_SECRET",
    "SCHOOL_ACCESS_TOKEN_SECRET",
  ] as const
  for (const key of requiredApi) {
    rows.push({
      name: key,
      status: role === "worker" ? "not_applicable" : envPresent(key) ? "configured" : "missing",
      detail: role === "worker" ? "Worker instance" : envPresent(key) ? "Present" : "Missing",
    })
  }

  const pushProvider = process.env.PUSH_PROVIDER?.trim() || "console"
  rows.push({
    name: "PUSH_PROVIDER",
    status: envPresent("PUSH_PROVIDER") ? "configured" : "missing",
    detail: pushProvider,
  })

  const fcm = resolveFcmCredentials(process.env)
  rows.push({
    name: "FCM credentials",
    status:
      pushProvider !== "fcm"
        ? "not_applicable"
        : fcm.configured
          ? "configured"
          : "missing",
    detail:
      pushProvider !== "fcm"
        ? "PUSH_PROVIDER is not fcm"
        : fcm.configured
          ? `Source: ${fcm.credentialSource} (values not printed)`
          : "FCM_* or FIREBASE_* incomplete",
  })

  if (role === "worker" || role === "unknown") {
    rows.push({
      name: "PUSH_JOB_LEASE_MS",
      status: envPresent("PUSH_JOB_LEASE_MS") ? "configured" : "missing",
      detail: process.env.PUSH_JOB_LEASE_MS?.trim() || "default 120000",
    })
    rows.push({
      name: "PUSH_RECONCILE_INTERVAL_MS",
      status: envPresent("PUSH_RECONCILE_INTERVAL_MS") ? "configured" : "missing",
      detail: process.env.PUSH_RECONCILE_INTERVAL_MS?.trim() || "default 60000",
    })
  }

  const instanceId = process.env.MMK_INSTANCE_ID?.trim() || process.env.HOSTNAME?.trim() || "unset"
  rows.push({
    name: "API/worker instance id",
    status: instanceId === "unset" ? "missing" : "configured",
    detail: instanceId,
  })

  console.log("# Notification staging readiness")
  console.log("TIME:", new Date().toISOString())
  console.log("")
  for (const row of rows) {
    console.log(`${row.status.padEnd(16)} | ${row.name} — ${row.detail}`)
  }

  const blockers = rows.filter((r) => r.status === "missing" || r.status === "unreachable")
  console.log("")
  if (blockers.length > 0) {
    console.log(`Blockers: ${blockers.length} (staging deployment not ready)`)
    process.exitCode = 1
  } else {
    console.log("No hard blockers detected (still run full STG-01..14 acceptance manually).")
  }
}

void main()