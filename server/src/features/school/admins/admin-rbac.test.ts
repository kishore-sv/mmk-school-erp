import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { schoolAdminAccounts, schoolAdminRolePermissions, schoolAdminRoles } from "../../../db/schema"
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

function csrfFrom(cookies: string): string | null {
  const match = cookies.split("; ").find((part) => part.startsWith("mmk_school_csrf="))
  return match ? decodeURIComponent(match.split("=")[1] ?? "") : null
}

async function platformLogin() {
  const response = await fetch(`${baseUrl}/v1/platform/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000" },
    body: JSON.stringify({ email: platformEmail, password: "Correct-horse-12" }),
  })
  return cookiesFrom(response)
}

async function createTestSchool(code: string, adminEmail: string) {
  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()
  const schoolId = await createSchool(
    actor!.id,
    {
      name: `RBAC ${code}`,
      schoolCode: code,
      website: "",
      email: `office+${code.toLowerCase()}@example.edu`,
      phone: "9840011101",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Tamil Nadu",
      city: "Chennai",
      postalCode: "600001",
      addressLine1: "1 Test Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2025-01-01",
      subscriptionEnd: "2026-01-01",
      adminName: "Super Admin",
      adminEmail,
      adminPhone: "9840011102",
      adminPassword: "Super-secure-12",
      adminPasswordConfirm: "Super-secure-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "rbac-test" },
  )
  return schoolId
}

test("finance admin is limited to assigned fee pages and APIs", async () => {
  const schoolCode = `RBAC-${Date.now().toString(36).toUpperCase()}`
  const superEmail = `super-${schoolCode.toLowerCase()}@example.edu`
  const financeEmail = `finance-${schoolCode.toLowerCase()}@example.edu`
  await platformLogin()
  await createTestSchool(schoolCode, superEmail)

  const db = getDb()
  const [superRow] = await db
    .select({ id: schoolAdminAccounts.id, schoolId: schoolAdminAccounts.schoolId })
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.email, superEmail))
    .limit(1)
  expect(superRow?.id).toBeTruthy()

  await db.update(schoolAdminAccounts).set({ mustChangePassword: false }).where(eq(schoolAdminAccounts.email, superEmail))

  const superLogin = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
      origin: "http://localhost:3001",
    },
    body: JSON.stringify({ email: superEmail, password: "Super-secure-12" }),
  })
  const superCookies = cookiesFrom(superLogin)
  const superCsrf = csrfFrom(superCookies)
  expect(superCsrf).toBeTruthy()

  const roleResponse = await fetch(`${baseUrl}/v1/school/admin-roles`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: superCookies,
      "x-csrf-token": superCsrf!,
      origin: "http://localhost:3001",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
    body: JSON.stringify({
      name: "Finance Admin",
      description: "Fee structures and collections only",
      permissions: [
        { resourceKey: "fee.structures", read: true, write: true },
        { resourceKey: "fee.collections", read: true, write: true },
      ],
      actions: [
        "fee.collections.record_offline",
        "fee.collections.apply_concession",
        "fee.collections.manage_payment_providers",
      ],
    }),
  })
  expect(roleResponse.status).toBe(201)
  const roleBody = (await roleResponse.json()) as { role: { id: string } }

  const createAdminResponse = await fetch(`${baseUrl}/v1/school/admins`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: superCookies,
      "x-csrf-token": superCsrf!,
      origin: "http://localhost:3001",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
    body: JSON.stringify({
      fullName: "Diya Finance",
      email: financeEmail,
      roleId: roleBody.role.id,
      initialPassword: "Finance-admin-12",
    }),
  })
  expect(createAdminResponse.status).toBe(201)

  await db
    .update(schoolAdminAccounts)
    .set({ mustChangePassword: false })
    .where(eq(schoolAdminAccounts.email, financeEmail))

  const financeLogin = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
      origin: "http://localhost:3001",
    },
    body: JSON.stringify({ email: financeEmail, password: "Finance-admin-12" }),
  })
  const financeCookies = cookiesFrom(financeLogin)

  const allowed = await fetch(`${baseUrl}/v1/school/fees/structures`, {
    headers: {
      cookie: financeCookies,
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
  })
  expect(allowed.status).toBe(200)

  const academicYears = await fetch(`${baseUrl}/v1/school/academic-years`, {
    headers: {
      cookie: financeCookies,
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
  })
  expect(academicYears.status).toBe(200)

  const grades = await fetch(`${baseUrl}/v1/school/grades`, {
    headers: {
      cookie: financeCookies,
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
  })
  expect(grades.status).toBe(200)

  const notifications = await fetch(`${baseUrl}/v1/school/realtime/notifications/unread-count`, {
    headers: {
      cookie: financeCookies,
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
  })
  expect(notifications.status).toBe(200)

  const denied = await fetch(`${baseUrl}/v1/school/students`, {
    headers: {
      cookie: financeCookies,
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
  })
  expect(denied.status).toBe(403)

  const providersList = await fetch(`${baseUrl}/v1/school/fees/payment-providers`, {
    headers: {
      cookie: financeCookies,
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
  })
  expect(providersList.status).toBe(200)

  const rolePermRows = await db
    .select()
    .from(schoolAdminRolePermissions)
    .where(eq(schoolAdminRolePermissions.roleId, roleBody.role.id))
  expect(rolePermRows.length).toBeGreaterThanOrEqual(2)

  const [roleRow] = await db.select().from(schoolAdminRoles).where(eq(schoolAdminRoles.id, roleBody.role.id))
  expect(roleRow?.name).toBe("Finance Admin")
})

test("collections read access can list payment providers without fee structures", async () => {
  const schoolCode = `RBAC-COL-${Date.now().toString(36).toUpperCase()}`
  const superEmail = `super-${schoolCode.toLowerCase()}@example.edu`
  const collectorEmail = `collector-${schoolCode.toLowerCase()}@example.edu`
  await platformLogin()
  await createTestSchool(schoolCode, superEmail)

  const db = getDb()
  await db.update(schoolAdminAccounts).set({ mustChangePassword: false }).where(eq(schoolAdminAccounts.email, superEmail))

  const superLogin = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
      origin: "http://localhost:3001",
    },
    body: JSON.stringify({ email: superEmail, password: "Super-secure-12" }),
  })
  const superCookies = cookiesFrom(superLogin)
  const superCsrf = csrfFrom(superCookies)
  expect(superCsrf).toBeTruthy()

  const roleResponse = await fetch(`${baseUrl}/v1/school/admin-roles`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: superCookies,
      "x-csrf-token": superCsrf!,
      origin: "http://localhost:3001",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
    body: JSON.stringify({
      name: "Collections clerk",
      description: "Collections only",
      permissions: [{ resourceKey: "fee.collections", read: true, write: false }],
      actions: [],
    }),
  })
  expect(roleResponse.status).toBe(201)
  const roleBody = (await roleResponse.json()) as { role: { id: string } }

  const createAdminResponse = await fetch(`${baseUrl}/v1/school/admins`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: superCookies,
      "x-csrf-token": superCsrf!,
      origin: "http://localhost:3001",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
    body: JSON.stringify({
      fullName: "Collector",
      email: collectorEmail,
      roleId: roleBody.role.id,
      initialPassword: "Collector-12",
    }),
  })
  expect(createAdminResponse.status).toBe(201)

  await db
    .update(schoolAdminAccounts)
    .set({ mustChangePassword: false })
    .where(eq(schoolAdminAccounts.email, collectorEmail))

  const collectorLogin = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
      origin: "http://localhost:3001",
    },
    body: JSON.stringify({ email: collectorEmail, password: "Collector-12" }),
  })
  const collectorCookies = cookiesFrom(collectorLogin)

  const providersList = await fetch(`${baseUrl}/v1/school/fees/payment-providers`, {
    headers: {
      cookie: collectorCookies,
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
  })
  expect(providersList.status).toBe(200)

  const saveDenied = await fetch(`${baseUrl}/v1/school/fees/payment-providers/paytm`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: collectorCookies,
      "x-csrf-token": csrfFrom(collectorCookies)!,
      origin: "http://localhost:3001",
      "x-mmk-school-host": `${schoolCode.toLowerCase()}.localhost:3001`,
    },
    body: JSON.stringify({ merchantId: "MID", merchantKey: "key", environment: "staging" }),
  })
  expect(saveDenied.status).toBe(403)
})