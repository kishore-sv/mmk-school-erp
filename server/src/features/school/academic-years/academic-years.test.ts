import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import { createSchool } from "../../platform/schools/schools.service"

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
  const { spawnSync } = await import("node:child_process")
  spawnSync("bun", ["src/db/seed.ts"], { cwd: process.cwd(), env: process.env, encoding: "utf8" })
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
  return (
    cookie
      .split("; ")
      .find((part) => part.startsWith("mmk_school_csrf="))
      ?.slice("mmk_school_csrf=".length) ?? ""
  )
}

async function schoolSession() {
  const actor = await findUserByEmail(getDb(), platformEmail)
  if (!actor) {
    throw new Error("Platform seed user missing.")
  }
  const schoolCode = `YEARS-${Date.now().toString(36).toUpperCase()}`
  const host = `${schoolCode.toLowerCase()}.localhost:3001`
  const origin = `http://${host}`
  await createSchool(
    actor.id,
    {
      name: "Years School",
      schoolCode,
      website: "",
      email: "office@years.example",
      phone: "9840099900",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Kerala",
      city: "Kochi",
      postalCode: "682001",
      addressLine1: "1 Academic Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      commercialNotes: "",
      description: "",
      adminName: "Years Admin",
      adminEmail: "years-admin@example.edu",
      adminPhone: "9840099901",
      adminPassword: "Years-password-12",
      adminPasswordConfirm: "Years-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "academic-years-test" },
  )
  const login = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      "x-mmk-school-host": host,
    },
    body: JSON.stringify({ email: "years-admin@example.edu", password: "Years-password-12" }),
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
    body: JSON.stringify({ newPassword: "Years-password-99", confirmPassword: "Years-password-99" }),
  })
  expect(changed.status).toBe(200)
  cookie = cookiesFrom(changed)
  csrf = csrfFrom(cookie)
  return { cookie, csrf, host, origin }
}

test("academic years can be created, listed, and activated", async () => {
  const { cookie, csrf, host, origin } = await schoolSession()
  const headers = {
    cookie,
    origin,
    "x-mmk-school-host": host,
    "x-csrf-token": decodeURIComponent(csrf),
    "content-type": "application/json",
  }
  const created = await fetch(`${baseUrl}/v1/school/academic-years`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: "2026–2027",
      code: "AY26",
      startDate: "2026-04-01",
      endDate: "2027-03-31",
    }),
  })
  expect(created.status).toBe(201)
  const createdBody = (await created.json()) as { academicYear: { id: string; status: string } }
  expect(createdBody.academicYear.status).toBe("draft")

  const overlap = await fetch(`${baseUrl}/v1/school/academic-years`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: "Overlap attempt",
      code: "AY27",
      startDate: "2026-06-01",
      endDate: "2027-01-31",
    }),
  })
  expect(overlap.status).toBe(409)

  const list = await fetch(`${baseUrl}/v1/school/academic-years`, {
    headers: { cookie, "x-mmk-school-host": host },
  })
  expect(list.status).toBe(200)
  const listBody = (await list.json()) as { academicYears: unknown[] }
  expect(listBody.academicYears.length).toBe(1)

  const activated = await fetch(`${baseUrl}/v1/school/academic-years/${createdBody.academicYear.id}/activate`, {
    method: "POST",
    headers,
    body: "{}",
  })
  expect(activated.status).toBe(200)
  const activatedBody = (await activated.json()) as { academicYear: { status: string } }
  expect(activatedBody.academicYear.status).toBe("active")

  const editedActive = await fetch(`${baseUrl}/v1/school/academic-years/${createdBody.academicYear.id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ name: "2026–2027 (updated)", description: "Main operating year" }),
  })
  expect(editedActive.status).toBe(200)

  const lockedDates = await fetch(`${baseUrl}/v1/school/academic-years/${createdBody.academicYear.id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ startDate: "2026-05-01" }),
  })
  expect(lockedDates.status).toBe(409)

  const deactivated = await fetch(`${baseUrl}/v1/school/academic-years/${createdBody.academicYear.id}/deactivate`, {
    method: "POST",
    headers,
    body: "{}",
  })
  expect(deactivated.status).toBe(200)
  const deactivatedBody = (await deactivated.json()) as { academicYear: { status: string } }
  expect(deactivatedBody.academicYear.status).toBe("upcoming")

  const fullEdit = await fetch(`${baseUrl}/v1/school/academic-years/${createdBody.academicYear.id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ startDate: "2026-04-15" }),
  })
  expect(fullEdit.status).toBe(200)
})