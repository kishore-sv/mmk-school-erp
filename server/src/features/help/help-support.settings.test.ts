import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../app"
import { getDb, resetDbForTests } from "../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../db/postgres-test"
import { schoolPortalSupportSettings } from "../../db/schema"
import { createSchool } from "../platform/schools/schools.service"
import { findUserByEmail } from "../platform/auth/auth.repository"
import { toPublicSupportContact } from "./support-settings.service"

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

async function csrfHeaders(cookie: string, host: string) {
  const csrfMatch = cookie.match(/mmk_school_csrf=([^;]+)/)
  const token = csrfMatch?.[1] ? decodeURIComponent(csrfMatch[1]) : ""
  return {
    cookie,
    origin: `http://${host}`,
    "x-mmk-school-host": host,
    "x-csrf-token": token,
    "content-type": "application/json",
  }
}

async function loginSchoolAdmin(host: string, email: string, password: string) {
  const login = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: `http://${host}`,
      "x-mmk-school-host": host,
    },
    body: JSON.stringify({ email, password }),
  })
  expect(login.status).toBe(200)
  return cookiesFrom(login)
}

test("support settings validation and portal dto filtering", async () => {
  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()

  const schoolCode = `HELP${Date.now()}`
  const created = await createSchool(
    actor!.id,
    {
      name: "Help Support School",
      schoolCode,
      website: "",
      email: "office@help.example",
      phone: "9840011100",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Tamil Nadu",
      city: "Chennai",
      postalCode: "600001",
      addressLine1: "1 School Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      commercialNotes: "",
      description: "",
      adminName: "Help Admin",
      adminEmail: "help-admin@example.edu",
      adminPhone: "9840011199",
      adminPassword: "Help-password-12",
      adminPasswordConfirm: "Help-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "help-support-test" },
  )

  const host = `${schoolCode.toLowerCase()}.localhost:3001`
  let cookie = await loginSchoolAdmin(host, "help-admin@example.edu", "Help-password-12")
  const csrfHeaders0 = await csrfHeaders(cookie, host)
  await fetch(`${baseUrl}/v1/school/auth/change-password`, {
    method: "POST",
    headers: csrfHeaders0,
    body: JSON.stringify({ newPassword: "Help-password-99", confirmPassword: "Help-password-99" }),
  })
  cookie = await loginSchoolAdmin(host, "help-admin@example.edu", "Help-password-99")

  const invalid = await fetch(`${baseUrl}/v1/school/help-support/settings`, {
    method: "PATCH",
    headers: await csrfHeaders(cookie, host),
    body: JSON.stringify({
      supportEmail: "not-an-email",
      supportPhone: "",
      emailEnabled: true,
      phoneEnabled: false,
      supportAvailability: "",
      supportMessage: "",
    }),
  })
  expect(invalid.status).toBe(400)

  const save = await fetch(`${baseUrl}/v1/school/help-support/settings`, {
    method: "PATCH",
    headers: await csrfHeaders(cookie, host),
    body: JSON.stringify({
      supportEmail: "support@help-school.edu",
      supportPhone: "9840012300",
      emailEnabled: true,
      phoneEnabled: true,
      supportAvailability: "Mon–Sat 9 AM – 4 PM",
      supportMessage: "We are happy to help.",
    }),
  })
  expect(save.status).toBe(200)

  const disableEmail = await fetch(`${baseUrl}/v1/school/help-support/settings`, {
    method: "PATCH",
    headers: await csrfHeaders(cookie, host),
    body: JSON.stringify({
      supportEmail: "support@help-school.edu",
      supportPhone: "9840012300",
      emailEnabled: false,
      phoneEnabled: true,
      supportAvailability: "Mon–Sat 9 AM – 4 PM",
      supportMessage: "",
    }),
  })
  expect(disableEmail.status).toBe(200)

  const [row] = await getDb()
    .select()
    .from(schoolPortalSupportSettings)
    .where(eq(schoolPortalSupportSettings.schoolId, created.id))
    .limit(1)
  const contact = toPublicSupportContact(row)
  expect(contact.email).toBeUndefined()
  expect(contact.phone).toBe("+919840012300")
  expect(contact.availability).toBe("Mon–Sat 9 AM – 4 PM")
})