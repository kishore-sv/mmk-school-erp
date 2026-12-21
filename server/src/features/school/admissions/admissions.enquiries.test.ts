import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { admissionEnquiries, admissionPortalSite } from "../../../db/schema"
import { resolveSchoolByCode } from "../../../middleware/tenant-host"
import { createSchool } from "../../platform/schools/schools.service"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import * as enquiryService from "./admission-enquiries.service"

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

async function schoolFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-mmk-school-host", schoolHost)
  return fetch(`${baseUrl}/v1/school${path}`, { ...init, headers })
}

test("parent query and public contact enquiry workflows", async () => {
  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()
  const schoolCode = `enq${Date.now().toString(36)}`
  schoolHost = `${schoolCode.toLowerCase()}.localhost:3001`
  const school = await createSchool(
    actor!.id,
    {
      name: "Enquiries Flow School",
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
      adminName: "Enquiries Admin",
      adminEmail: `admin+${schoolCode}@example.edu`,
      adminPhone: "9840011102",
      adminPassword: "Correct-horse-12",
      adminPasswordConfirm: "Correct-horse-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "enquiries-test" },
  )

  await getDb().insert(admissionPortalSite).values({ schoolId: school.id }).onConflictDoNothing()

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
  const { accountId } = (await applicantRegister.json()) as { accountId: string }

  const resolvedSchool = await resolveSchoolByCode(schoolCode)
  expect(resolvedSchool).not.toBeNull()

  const createdQuery = await enquiryService.createApplicantEnquiry(resolvedSchool!, accountId, {
    contactName: "Test Parent",
    contactEmail: parentEmail,
    contactPhone: "9840011199",
    subject: "Fee clarification",
    message: "What are the application fees?",
  })
  expect(createdQuery.referenceNumber.startsWith("ENQ-")).toBe(true)

  const adminList = await enquiryService.listAdminEnquiries(resolvedSchool!, {
    page: 1,
    pageSize: 20,
    channel: "parent_query",
    sortBy: "updatedAt",
    sortDir: "desc",
  })
  expect(adminList.items.some((row) => row.id === createdQuery.id)).toBe(true)

  const replied = await enquiryService.adminReplyToParentEnquiry(
    resolvedSchool!,
    school.initialAdmin.id,
    createdQuery.id,
    { message: "Fees are listed on the admissions portal." },
  )
  expect(replied.messages?.length).toBeGreaterThan(1)

  const parentList = await enquiryService.listApplicantEnquiries(resolvedSchool!, accountId)
  const listed = parentList.items.find((row) => row.id === createdQuery.id)
  expect(listed?.lastAdminReplyPreview).toContain("admissions portal")

  const parentDetail = await enquiryService.getApplicantEnquiry(resolvedSchool!, accountId, createdQuery.id)
  expect(parentDetail.messages.some((msg) => msg.authorKind === "admin")).toBe(true)

  await enquiryService.adminUpdateEnquiryStatus(resolvedSchool!, school.initialAdmin.id, createdQuery.id, {
    status: "resolved",
    note: "Glad we could help.",
  })
  const resolvedList = await enquiryService.listApplicantEnquiries(resolvedSchool!, accountId)
  const resolvedRow = resolvedList.items.find((row) => row.id === createdQuery.id)
  expect(resolvedRow?.status).toBe("resolved")
  expect(resolvedRow?.lastAdminReplyPreview).toContain("Glad we could help")

  const publicCreated = await enquiryService.createPublicContactEnquiry(
    resolvedSchool!,
    "127.0.0.1",
    {
      contactName: "Visitor",
      contactEmail: "visitor@example.edu",
      contactPhone: "9840011188",
      subject: "Campus visit",
      message: "Can we visit next week?",
    },
    crypto.randomUUID(),
  )
  expect(publicCreated.referenceNumber.startsWith("PCE-")).toBe(true)

  const db = getDb()
  const [publicRow] = await db
    .select()
    .from(admissionEnquiries)
    .where(eq(admissionEnquiries.id, publicCreated.id))
    .limit(1)
  expect(publicRow?.channel).toBe("public_contact")
  expect(publicRow?.applicantAccountId).toBeNull()
})