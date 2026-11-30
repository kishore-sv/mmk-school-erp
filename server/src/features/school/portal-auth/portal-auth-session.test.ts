import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"

import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { staffAccounts } from "../../../db/schema"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { hashPassword } from "../../platform/auth/password"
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
  const schoolCode = `PA-${Date.now().toString(36).toUpperCase()}`
  const host = `${schoolCode.toLowerCase()}.localhost:3001`
  const origin = `http://${host}`
  await createSchool(
    actor.id,
    {
      name: "Portal Auth School",
      schoolCode,
      website: "",
      email: "office@pa.example",
      phone: "9840099800",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Kerala",
      city: "Kochi",
      postalCode: "682001",
      addressLine1: "1 Portal Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      commercialNotes: "",
      description: "",
      adminName: "Portal Admin",
      adminEmail: "pa-admin@example.edu",
      adminPhone: "9840099801",
      adminPassword: "PA-password-12",
      adminPasswordConfirm: "PA-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "portal-auth-test" },
  )
  const login = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-mmk-school-host": host },
    body: JSON.stringify({ email: "pa-admin@example.edu", password: "PA-password-12" }),
  })
  expect(login.status).toBe(200)
  let cookie = cookiesFrom(login)
  let csrf = csrfFrom(cookie)
  await fetch(`${baseUrl}/v1/school/auth/change-password`, {
    method: "POST",
    headers: {
      cookie,
      origin,
      "x-mmk-school-host": host,
      "x-csrf-token": decodeURIComponent(csrf),
      "content-type": "application/json",
    },
    body: JSON.stringify({ newPassword: "PA-password-99", confirmPassword: "PA-password-99" }),
  })
  const relogin = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-mmk-school-host": host },
    body: JSON.stringify({ email: "pa-admin@example.edu", password: "PA-password-99" }),
  })
  cookie = cookiesFrom(relogin)
  csrf = csrfFrom(cookie)
  return { cookie, csrf, host, origin, schoolCode: schoolCode.toLowerCase() }
}

type MobileAuth = {
  user: { accountId: string }
  session: { accessToken: string; refreshToken: string }
}

async function mobileLogin(schoolCode: string, username: string, password: string, role: "teacher") {
  const response = await fetch(`${baseUrl}/v1/mobile/portal/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mmk-client": "mobile" },
    body: JSON.stringify({ schoolCode, username, password, role }),
  })
  expect(response.status).toBe(200)
  return (await response.json()) as MobileAuth
}

test("mobile refresh rotates and grace accepts a recently replaced refresh token", async () => {
  const admin = await schoolSession()
  const teacherEmail = `portal-teacher-${Date.now()}@example.edu`
  const createTeacher = await fetch(`${baseUrl}/v1/school/teachers`, {
    method: "POST",
    headers: {
      cookie: admin.cookie,
      origin: admin.origin,
      "x-mmk-school-host": admin.host,
      "x-csrf-token": decodeURIComponent(admin.csrf),
      "content-type": "application/json",
    },
    body: JSON.stringify({
      firstName: "Portal",
      lastName: "Teacher",
      designation: "Teacher",
      joiningDate: "2026-04-01",
      workEmail: teacherEmail,
      addressLine1: "1 St",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682001",
      country: "India",
    }),
  })
  expect(createTeacher.status).toBe(201)
  const portalPassword = "Teacher-login-12"
  await getDb()
    .update(staffAccounts)
    .set({ passwordHash: await hashPassword(portalPassword), mustChangePassword: false })
    .where(eq(staffAccounts.loginUsername, teacherEmail.toLowerCase()))

  const login = await mobileLogin(admin.schoolCode, teacherEmail, portalPassword, "teacher")
  const firstRefresh = await fetch(`${baseUrl}/v1/mobile/portal/auth/refresh`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mmk-client": "mobile" },
    body: JSON.stringify({ schoolCode: admin.schoolCode, refreshToken: login.session.refreshToken }),
  })
  expect(firstRefresh.status).toBe(200)

  const graceReuse = await fetch(`${baseUrl}/v1/mobile/portal/auth/refresh`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mmk-client": "mobile" },
    body: JSON.stringify({ schoolCode: admin.schoolCode, refreshToken: login.session.refreshToken }),
  })
  expect(graceReuse.status).toBe(200)
})

test("mobile logout revokes refresh", async () => {
  const admin = await schoolSession()
  const teacherEmail = `portal-teacher-logout-${Date.now()}@example.edu`
  const createTeacher = await fetch(`${baseUrl}/v1/school/teachers`, {
    method: "POST",
    headers: {
      cookie: admin.cookie,
      origin: admin.origin,
      "x-mmk-school-host": admin.host,
      "x-csrf-token": decodeURIComponent(admin.csrf),
      "content-type": "application/json",
    },
    body: JSON.stringify({
      firstName: "Logout",
      lastName: "Teacher",
      designation: "Teacher",
      joiningDate: "2026-04-01",
      workEmail: teacherEmail,
      addressLine1: "1 St",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682001",
      country: "India",
    }),
  })
  expect(createTeacher.status).toBe(201)
  const portalPassword = "Teacher-login-12"
  await getDb()
    .update(staffAccounts)
    .set({ passwordHash: await hashPassword(portalPassword), mustChangePassword: false })
    .where(eq(staffAccounts.loginUsername, teacherEmail.toLowerCase()))

  const login = await mobileLogin(admin.schoolCode, teacherEmail, portalPassword, "teacher")
  const logout = await fetch(`${baseUrl}/v1/mobile/portal/auth/logout`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mmk-client": "mobile" },
    body: JSON.stringify({ schoolCode: admin.schoolCode, refreshToken: login.session.refreshToken }),
  })
  expect(logout.status).toBe(204)
  const refresh = await fetch(`${baseUrl}/v1/mobile/portal/auth/refresh`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mmk-client": "mobile" },
    body: JSON.stringify({ schoolCode: admin.schoolCode, refreshToken: login.session.refreshToken }),
  })
  expect(refresh.status).toBe(401)
})