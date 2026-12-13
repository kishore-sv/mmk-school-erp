import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { academicYears, admissionApplicantAccounts, grades } from "../../../db/schema"
import { createSchool } from "../../platform/schools/schools.service"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import { resolveSchoolByCode } from "../../../middleware/tenant-host"
import * as applicationService from "./admission-applications.service"
import * as applicantPortal from "./admission-applicant-portal.service"
import * as applicantAuth from "./admission-applicant.service"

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

async function schoolFetch(host: string, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-mmk-school-host", host)
  return fetch(`${baseUrl}/v1/school${path}`, { ...init, headers })
}

async function registerApplicant(host: string, email: string) {
  const otpRes = await schoolFetch(host, "/admissions/applicant/auth/signup/request-otp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  })
  const { devOnlyOtp } = (await otpRes.json()) as { devOnlyOtp?: string }
  await schoolFetch(host, "/admissions/applicant/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "Correct-horse-12", otp: devOnlyOtp }),
  })
  const login = await schoolFetch(host, "/admissions/applicant/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "Correct-horse-12" }),
  })
  const { token } = (await login.json()) as { token: string }
  return token
}

async function createTestSchool(suffix: string) {
  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()
  const schoolCode = `sec${suffix}${Date.now().toString(36)}`
  const host = `${schoolCode.toLowerCase()}.localhost:3001`
  const school = await createSchool(
    actor!.id,
    {
      name: `Security School ${suffix}`,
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
      adminName: "Sec Admin",
      adminEmail: `admin+${schoolCode}@example.edu`,
      adminPhone: "9840011102",
      adminPassword: "Correct-horse-12",
      adminPasswordConfirm: "Correct-horse-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: `admissions-security-${suffix}` },
  )
  const resolved = await resolveSchoolByCode(schoolCode)
  expect(resolved).not.toBeNull()
  return { school, schoolCode, host, resolved: resolved! }
}

test("tenant and parent isolation for admission applications", async () => {
  const a = await createTestSchool("a")
  const b = await createTestSchool("b")

  const tokenA = await registerApplicant(a.host, `parent-a+${a.schoolCode}@example.edu`)
  const tokenOtherOnA = await registerApplicant(a.host, `parent-other+${a.schoolCode}@example.edu`)
  await registerApplicant(b.host, `parent-b+${b.schoolCode}@example.edu`)

  const db = getDb()
  let [yearA] = await db.select().from(academicYears).where(eq(academicYears.schoolId, a.school.id)).limit(1)
  if (!yearA) {
    ;[yearA] = await db
      .insert(academicYears)
      .values({
        schoolId: a.school.id,
        name: "2025-26",
        code: `AY${a.schoolCode}`,
        startDate: "2025-04-01",
        endDate: "2026-03-31",
        status: "active",
      })
      .returning()
  }
  let [gradeA] = await db.select().from(grades).where(eq(grades.schoolId, a.school.id)).limit(1)
  if (!gradeA) {
    ;[gradeA] = await db
      .insert(grades)
      .values({ schoolId: a.school.id, name: "Grade 1", code: "G1", displayOrder: 1 })
      .returning()
  }
  const [acctA] = await db
    .select({ id: admissionApplicantAccounts.id })
    .from(admissionApplicantAccounts)
    .where(eq(admissionApplicantAccounts.schoolId, a.school.id))
    .limit(1)
  expect(acctA).toBeTruthy()

  const createRes = await schoolFetch(a.host, "/admissions/applicant/applications", {
    method: "POST",
    headers: { "content-type": "application/json", "x-admission-applicant-token": tokenA },
    body: JSON.stringify({
      academicYearId: yearA!.id,
      gradeId: gradeA!.id,
      applicantFirstName: "Secure",
      applicantLastName: "Child",
      dateOfBirth: "2019-05-05",
      parentEmail: `parent-a+${a.schoolCode}@example.edu`,
    }),
  })
  expect(createRes.status).toBe(201)
  const { id: applicationId } = (await createRes.json()) as { id: string }

  await applicationService.addAdminNote(a.resolved, a.school.initialAdmin.id, applicationId, {
    body: "Internal only — do not share",
  })

  const detailForParentA = await applicantPortal.getApplicantApplication(a.resolved, acctA!.id, applicationId)
  expect("internalNotes" in detailForParentA).toBe(false)
  expect(detailForParentA.timeline.some((e) => e.kind === "admin_note")).toBe(false)

  await expect(applicationService.getApplicationDetail(b.resolved, applicationId)).rejects.toMatchObject({
    code: "NOT_FOUND",
  })

  const [acctB] = await db
    .select({ id: admissionApplicantAccounts.id })
    .from(admissionApplicantAccounts)
    .where(eq(admissionApplicantAccounts.schoolId, b.school.id))
    .limit(1)

  await expect(applicantPortal.getApplicantApplication(a.resolved, acctB!.id, applicationId)).rejects.toMatchObject({
    code: "NOT_FOUND",
  })

  const httpOtherParent = await schoolFetch(a.host, `/admissions/applicant/applications/${applicationId}`, {
    headers: { "x-admission-applicant-token": tokenOtherOnA },
  })
  expect(httpOtherParent.status).toBe(404)

  const wrongSchoolHttp = await schoolFetch(b.host, `/admissions/applicant/applications/${applicationId}`, {
    headers: { "x-admission-applicant-token": tokenA },
  })
  expect([401, 404]).toContain(wrongSchoolHttp.status)

  await expect(
    applicantAuth.submitApplicantApplication(a.resolved, acctB!.id, applicationId),
  ).rejects.toMatchObject({ code: "NOT_FOUND" })
})