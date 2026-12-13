import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { academicYears, admissionApplications, grades, schoolAdminAccounts } from "../../../db/schema"
import { resolveSchoolByCode } from "../../../middleware/tenant-host"
import { createSchool } from "../../platform/schools/schools.service"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import { loadEffectivePermissions } from "../authorization/authorization.service"
import * as dashboardService from "./admission-dashboard.service"

let server: Server
let baseUrl = ""
const platformEmail = "mmkerp@gmail.com"
let schoolHost = ""
let schoolId = ""
let academicYearId = ""
let gradeId = ""
let adminId = ""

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

async function schoolFetch(path: string, init: RequestInit & { csrf?: string; cookies?: string } = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-mmk-school-host", schoolHost)
  if (init.csrf) headers.set("x-csrf-token", init.csrf)
  if (init.cookies) headers.set("cookie", init.cookies)
  return fetch(`${baseUrl}/v1/school${path}`, { ...init, headers })
}

test("admission dashboard aggregates status counts and tenant scope", async () => {
  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()
  const schoolCode = `dash${Date.now().toString(36)}`
  schoolHost = `${schoolCode.toLowerCase()}.localhost:3001`
  const school = await createSchool(
    actor!.id,
    {
      name: "Dashboard School",
      schoolCode,
      website: "",
      email: `office+${schoolCode}@example.edu`,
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
      adminName: "Dashboard Admin",
      adminEmail: `admin+${schoolCode}@example.edu`,
      adminPhone: "9840011102",
      adminPassword: "Correct-horse-12",
      adminPasswordConfirm: "Correct-horse-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "dashboard-test" },
  )
  schoolId = school.id

  const db = getDb()
  const [year] = await db
    .insert(academicYears)
    .values({
      schoolId: school.id,
      name: "2025-26",
      code: "AY2526D",
      startDate: "2025-04-01",
      endDate: "2026-03-31",
      status: "active",
    })
    .returning()
  academicYearId = year!.id

  const [grade] = await db
    .insert(grades)
    .values({ schoolId: school.id, name: "Grade 1", code: "G1", displayOrder: 1 })
    .returning()
  gradeId = grade!.id

  await db.insert(admissionApplications).values([
    {
      schoolId: school.id,
      applicationNumber: "APP-00001",
      status: "submitted",
      academicYearId,
      gradeId,
      applicantFirstName: "A",
      applicantLastName: "One",
      dateOfBirth: "2018-01-01",
      submittedAt: new Date("2025-06-01T10:00:00.000Z"),
    },
    {
      schoolId: school.id,
      applicationNumber: "APP-00002",
      status: "accepted",
      academicYearId,
      gradeId,
      applicantFirstName: "B",
      applicantLastName: "Two",
      dateOfBirth: "2018-02-01",
      submittedAt: new Date("2025-06-02T10:00:00.000Z"),
      acceptedAt: new Date("2025-06-03T10:00:00.000Z"),
    },
    {
      schoolId: school.id,
      applicationNumber: "APP-00003",
      status: "draft",
      academicYearId,
      gradeId,
      applicantFirstName: "C",
      applicantLastName: "Three",
      dateOfBirth: "2018-03-01",
    },
  ])

  const resolved = await resolveSchoolByCode(schoolCode)
  expect(resolved).not.toBeNull()

  const [admin] = await db
    .select({ id: schoolAdminAccounts.id })
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.schoolId, school.id))
    .limit(1)
  expect(admin).toBeTruthy()
  adminId = admin!.id

  const permissions = await loadEffectivePermissions(school.id, adminId)
  const data = await dashboardService.getAdmissionDashboard(resolved!, permissions, {
    academicYearId,
    trendGranularity: "daily",
  })

  expect(data.summary.totalApplications).toBe(3)
  expect(data.summary.submittedApplications).toBe(1)
  expect(data.summary.acceptedApplications).toBe(1)
  expect(data.summary.pendingEnrollment).toBe(1)
  expect(data.statusDistribution.find((s) => s.status === "submitted")?.count).toBe(1)
  expect(data.admissionFunnel[0]?.count).toBe(3)
  expect(data.admissionFunnel[1]?.count).toBe(2)
  expect(data.classWise[0]?.total).toBe(3)
  expect(data.paymentAnalytics).toEqual({ enabled: false })

  const activity = await dashboardService.listAdmissionDashboardActivity(resolved!, permissions, {
    academicYearId,
    page: 1,
    pageSize: 10,
  })
  expect(activity.pagination.total).toBeGreaterThanOrEqual(0)
})