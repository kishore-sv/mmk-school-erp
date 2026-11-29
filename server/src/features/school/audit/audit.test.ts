import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { createSchool } from "../../platform/schools/schools.service"
import { findUserByEmail } from "../../platform/auth/auth.repository"

let server: Server
let baseUrl = ""
const platformEmail = "mmkerp@gmail.com"

beforeAll(async () => {
  process.env.NODE_ENV = "test"
  process.env.POSTGRES_URL = resolveTestPostgresUrl(process.env)
  await ensurePostgresDatabase(process.env.POSTGRES_URL)
  resetDbForTests()
  const { migrate } = await import("drizzle-orm/bun-sql/migrator")
  await migrate(getDb(), { migrationsFolder: "./src/db/migrations" })

  process.env.PLATFORM_ADMIN_SEED_EMAIL = platformEmail
  process.env.PLATFORM_ADMIN_SEED_PASSWORD = "Correct-horse-12"
  process.env.PLATFORM_ADMIN_SEED_NAME = "MMK Platform Administrator"
  const { spawnSync } = await import("node:child_process")
  const seeded = spawnSync("bun", ["src/db/seed.ts"], { cwd: process.cwd(), env: process.env, encoding: "utf8" })
  if (seeded.status !== 0 && !seeded.stderr.includes("already")) {
    throw new Error(seeded.stderr || seeded.stdout)
  }
  const app = createApp()
  server = app.listen(0, "127.0.0.1")
  await new Promise((resolve) => server.once("listening", resolve))
  const address = server.address()
  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind a port.")
  }
  baseUrl = `http://127.0.0.1:${address.port}`
})

afterAll(() => {
  server.close()
})

function cookiesFrom(response: Response): string {
  const list = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : []
  return list.map((cookie) => cookie.split(";")[0]).join("; ")
}

function csrfFrom(cookie: string): string {
  const match = cookie
    .split("; ")
    .find((part) => part.startsWith("mmk_school_csrf="))
  if (!match) {
    throw new Error("CSRF cookie missing.")
  }
  return match.slice("mmk_school_csrf=".length)
}

async function schoolSession() {
  const actor = await findUserByEmail(getDb(), platformEmail)
  if (!actor) {
    throw new Error("Platform seed user missing.")
  }
  const schoolCode = `AUDIT-${Date.now().toString(36).toUpperCase()}`
  const host = `${schoolCode.toLowerCase()}.localhost:3001`
  const origin = `http://${host}`
  await createSchool(
    actor.id,
    {
      name: "Audit School",
      schoolCode,
      website: "",
      email: "office@audit.example",
      phone: "9840099902",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Kerala",
      city: "Kochi",
      postalCode: "682001",
      addressLine1: "1 Audit Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      commercialNotes: "",
      description: "",
      adminName: "Audit Admin",
      adminEmail: "audit-admin@example.edu",
      adminPhone: "9840099903",
      adminPassword: "Audit-password-12",
      adminPasswordConfirm: "Audit-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "audit-test" },
  )
  const login = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      "x-mmk-school-host": host,
    },
    body: JSON.stringify({ email: "audit-admin@example.edu", password: "Audit-password-12" }),
  })
  expect(login.status).toBe(200)
  let cookie = cookiesFrom(login)
  let csrf = csrfFrom(cookie)
  const changed = await fetch(`${baseUrl}/v1/school/auth/change-password`, {
    method: "POST",
    headers: {
      cookie,
      origin,
      "x-mmk-school-host": host,
      "x-csrf-token": decodeURIComponent(csrf),
      "content-type": "application/json",
    },
    body: JSON.stringify({ newPassword: "Audit-password-99", confirmPassword: "Audit-password-99" }),
  })
  expect(changed.status).toBe(200)
  cookie = cookiesFrom(changed)
  csrf = csrfFrom(cookie)
  return { cookie, csrf, host, origin }
}

test("school audit and session endpoints return scoped data", async () => {
  const { cookie, csrf, host, origin } = await schoolSession()
  const headers = {
    cookie,
    origin,
    "x-mmk-school-host": host,
    "x-csrf-token": decodeURIComponent(csrf),
    "content-type": "application/json",
  }

  const sessions = await fetch(`${baseUrl}/v1/school/auth/sessions`, {
    headers: { cookie, "x-mmk-school-host": host },
  })
  expect(sessions.status).toBe(200)
  const sessionsBody = (await sessions.json()) as {
    policy: { idleTimeoutSeconds: number }
    sessions: Array<{ current: boolean; status: string }>
  }
  expect(sessionsBody.policy.idleTimeoutSeconds).toBeGreaterThan(0)
  expect(sessionsBody.sessions.some((session) => session.current)).toBe(true)

  const audits = await fetch(`${baseUrl}/v1/school/audit-events?page=1&pageSize=10`, {
    headers: { cookie, "x-mmk-school-host": host },
  })
  expect(audits.status).toBe(200)
  const auditBody = (await audits.json()) as {
    events: Array<{ id: string; action: string }>
    pagination: { total: number }
  }
  expect(auditBody.pagination.total).toBeGreaterThan(0)
  expect(auditBody.events.some((event) => event.action.startsWith("school_admin."))).toBe(true)

  const first = auditBody.events[0]
  expect(first).toBeDefined()
  const detail = await fetch(`${baseUrl}/v1/school/audit-events/${first!.id}`, {
    headers: { cookie, "x-mmk-school-host": host },
  })
  expect(detail.status).toBe(200)
})