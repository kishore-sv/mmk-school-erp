import { afterAll, beforeAll, expect, test } from "bun:test"
import { eq } from "drizzle-orm"

import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import {
  admissionApplicantAccounts,
  admissionApplicationPayments,
  admissionApplications,
  academicYears,
  grades,
} from "../../../db/schema"
import { createSchool } from "../../platform/schools/schools.service"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import { resolveSchoolByCode } from "../../../middleware/tenant-host"
import {
  markApplicationPaymentFailed,
  markApplicationPaymentSuccess,
} from "./admission-application-payment.service"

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
})

afterAll(() => {})

async function seedPaidApplication(schoolId: string, internalOrderId: string) {
  const db = getDb()
  const [applicant] = await db
    .insert(admissionApplicantAccounts)
    .values({
      schoolId,
      email: `pay+${internalOrderId}@example.edu`,
      passwordHash: "test-hash",
      emailVerifiedAt: new Date(),
    })
    .returning()
  const applicantAccountId = applicant!.id
  let [year] = await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).limit(1)
  if (!year) {
    ;[year] = await db
      .insert(academicYears)
      .values({
        schoolId,
        name: "2025-26",
        code: `AY${Date.now()}`,
        startDate: "2025-04-01",
        endDate: "2026-03-31",
        status: "active",
      })
      .returning()
  }
  let [grade] = await db.select().from(grades).where(eq(grades.schoolId, schoolId)).limit(1)
  if (!grade) {
    ;[grade] = await db
      .insert(grades)
      .values({ schoolId, name: "Grade 1", code: "G1", displayOrder: 1 })
      .returning()
  }

  const [app] = await db
    .insert(admissionApplications)
    .values({
      schoolId,
      applicationNumber: `APP-${Date.now()}`,
      status: "draft",
      academicYearId: year!.id,
      gradeId: grade!.id,
      applicantAccountId,
      applicantFirstName: "Pay",
      applicantLastName: "Test",
      dateOfBirth: "2018-01-01",
      applicationFeeAmountPaise: 50000,
      paymentStatus: "pending",
      paymentTransactionRef: internalOrderId,
    })
    .returning()

  const [payment] = await db
    .insert(admissionApplicationPayments)
    .values({
      schoolId,
      applicationId: app!.id,
      applicantAccountId,
      amountPaise: 50000,
      status: "initiated",
      provider: "paytm",
      internalOrderId,
    })
    .returning()

  return { app: app!, payment: payment! }
}

test("markApplicationPaymentSuccess is idempotent and rejects amount mismatch", async () => {
  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()
  const schoolCode = `pay${Date.now().toString(36)}`
  const school = await createSchool(
    actor!.id,
    {
      name: "Payment Test School",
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
      adminName: "Pay Admin",
      adminEmail: `admin+${schoolCode}@example.edu`,
      adminPhone: "9840011102",
      adminPassword: "Correct-horse-12",
      adminPasswordConfirm: "Correct-horse-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "admission-payment-test" },
  )

  const resolved = await resolveSchoolByCode(schoolCode)
  expect(resolved).not.toBeNull()

  const orderId = `ADM-test-${Date.now()}`
  const { app, payment } = await seedPaidApplication(school.id, orderId)

  await markApplicationPaymentSuccess(resolved!, orderId, { TXNAMOUNT: "500.00" })
  const again = await markApplicationPaymentSuccess(resolved!, orderId, { TXNAMOUNT: "500.00" })
  expect(again.id).toBe(payment.id)

  const db = getDb()
  const [updatedApp] = await db
    .select({ paymentStatus: admissionApplications.paymentStatus })
    .from(admissionApplications)
    .where(eq(admissionApplications.id, app.id))
    .limit(1)
  expect(updatedApp?.paymentStatus).toBe("paid")

  const badOrder = `ADM-bad-${Date.now()}`
  await seedPaidApplication(school.id, badOrder)
  await expect(markApplicationPaymentSuccess(resolved!, badOrder, { TXNAMOUNT: "100.00" })).rejects.toMatchObject({
    code: "AMOUNT_MISMATCH",
  })
})

test("markApplicationPaymentFailed updates draft application payment status", async () => {
  const actor = await findUserByEmail(getDb(), platformEmail)
  const schoolCode = `payf${Date.now().toString(36)}`
  const school = await createSchool(
    actor!.id,
    {
      name: "Payment Fail School",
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
      adminName: "Pay Admin",
      adminEmail: `admin+${schoolCode}@example.edu`,
      adminPhone: "9840011102",
      adminPassword: "Correct-horse-12",
      adminPasswordConfirm: "Correct-horse-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "admission-payment-fail-test" },
  )
  const resolved = await resolveSchoolByCode(schoolCode)
  expect(resolved).not.toBeNull()

  const orderId = `ADM-fail-${Date.now()}`
  const { app, payment } = await seedPaidApplication(school.id, orderId)

  await markApplicationPaymentFailed(resolved!, payment.id, { STATUS: "TXN_FAILURE" })

  const db = getDb()
  const [updatedPayment] = await db
    .select({ status: admissionApplicationPayments.status })
    .from(admissionApplicationPayments)
    .where(eq(admissionApplicationPayments.id, payment.id))
    .limit(1)
  expect(updatedPayment?.status).toBe("failed")

  const [updatedApp] = await db
    .select({ paymentStatus: admissionApplications.paymentStatus })
    .from(admissionApplications)
    .where(eq(admissionApplications.id, app.id))
    .limit(1)
  expect(updatedApp?.paymentStatus).toBe("failed")
})