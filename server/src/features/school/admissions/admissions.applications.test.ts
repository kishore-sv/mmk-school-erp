import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { academicYears, grades } from "../../../db/schema"
import { createSchool } from "../../platform/schools/schools.service"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import { resolveSchoolByCode } from "../../../middleware/tenant-host"
import * as applicationService from "./admission-applications.service"

let server: Server
let baseUrl = ""
const platformEmail = "mmkerp@gmail.com"
let schoolHost = ""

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
  if (init.csrf) {
    headers.set("x-csrf-token", init.csrf)
  }
  if (init.cookies) {
    headers.set("cookie", init.cookies)
  }
  return fetch(`${baseUrl}/v1/school${path}`, { ...init, headers })
}

test("admission application submit, review, correction, accept workflow", async () => {
  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()
  const schoolCode = `adm${Date.now().toString(36)}`
  schoolHost = `${schoolCode.toLowerCase()}.localhost:3001`
  const school = await createSchool(
    actor!.id,
    {
      name: "Admissions Flow School",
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
      adminName: "Admissions Admin",
      adminEmail: `admin+${schoolCode}@example.edu`,
      adminPhone: "9840011102",
      adminPassword: "Correct-horse-12",
      adminPasswordConfirm: "Correct-horse-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "admissions-test" },
  )

  const db = getDb()
  let [year] = await db.select().from(academicYears).where(eq(academicYears.schoolId, school.id)).limit(1)
  if (!year) {
    ;[year] = await db
      .insert(academicYears)
      .values({
        schoolId: school.id,
        name: "2025-26",
        code: "AY2526",
        startDate: "2025-04-01",
        endDate: "2026-03-31",
        status: "active",
      })
      .returning()
  }
  let [grade] = await db.select().from(grades).where(eq(grades.schoolId, school.id)).limit(1)
  if (!grade) {
    ;[grade] = await db
      .insert(grades)
      .values({ schoolId: school.id, name: "Grade 1", code: "G1", displayOrder: 1 })
      .returning()
  }

  const parentEmail = `parent+${schoolCode}@example.edu`
  const otpRes = await schoolFetch("/admissions/applicant/auth/signup/request-otp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: parentEmail }),
  })
  expect(otpRes.status).toBe(200)
  const { devOnlyOtp } = (await otpRes.json()) as { devOnlyOtp?: string }
  expect(devOnlyOtp).toBeTruthy()

  const applicantRegister = await schoolFetch("/admissions/applicant/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: parentEmail, password: "Correct-horse-12", otp: devOnlyOtp }),
  })
  expect(applicantRegister.status).toBe(201)

  const applicantLogin = await schoolFetch("/admissions/applicant/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: parentEmail, password: "Correct-horse-12" }),
  })
  expect(applicantLogin.status).toBe(200)
  const { token } = (await applicantLogin.json()) as { token: string }

  const createAppRes = await schoolFetch("/admissions/applicant/applications", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-admission-applicant-token": token,
    },
    body: JSON.stringify({
      academicYearId: year!.id,
      gradeId: grade!.id,
      applicantFirstName: "Riya",
      applicantLastName: "Sharma",
      dateOfBirth: "2018-04-12",
      parentEmail: `parent+${schoolCode}@example.edu`,
      parentPhone: "9876500001",
    }),
  })
  expect(createAppRes.status).toBe(201)
  const created = (await createAppRes.json()) as { id: string }
  const submitRes = await schoolFetch(`/admissions/applicant/applications/${created.id}/submit`, {
    method: "POST",
    headers: { "x-admission-applicant-token": token },
  })
  expect(submitRes.status).toBe(200)

  const resolved = await resolveSchoolByCode(schoolCode)
  expect(resolved).not.toBeNull()
  const meta = { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "admissions-test" }
  const adminId = school.initialAdmin.id

  const list = await applicationService.listApplications(resolved!, { page: 1, pageSize: 20, status: ["submitted"] })
  expect(list.items.some((row) => row.id === created.id)).toBe(true)

  let detail = await applicationService.getApplicationDetail(resolved!, created.id)
  expect(detail.status).toBe("submitted")

  await applicationService.requestCorrections(resolved!, adminId, created.id, {
    expectedStatusVersion: detail.statusVersion,
    fieldKeys: ["applicantFirstName"],
    documentKeys: [],
    instructions: "Please fix the first name spelling.",
    deadline: "2099-12-31",
  }, meta)

  const resubmitRes = await schoolFetch(`/admissions/applicant/applications/${created.id}/resubmit-corrections`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-admission-applicant-token": token,
    },
    body: JSON.stringify({ applicantFirstName: "Riya" }),
  })
  expect(resubmitRes.status).toBe(200)

  detail = await applicationService.getApplicationDetail(resolved!, created.id)
  expect(detail.status).toBe("submitted")

  const accepted = await applicationService.acceptApplication(
    resolved!,
    adminId,
    created.id,
    { expectedStatusVersion: detail.statusVersion },
    meta,
  )
  expect(accepted.status).toBe("accepted")

  const pending = await applicationService.listApplications(resolved!, {
    page: 1,
    pageSize: 20,
    status: ["accepted"],
  })
  expect(pending.items.some((row) => row.id === created.id)).toBe(true)
})