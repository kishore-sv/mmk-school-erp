import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { decryptSecret, type EncryptedSecretPayload } from "../../../lib/secret-encryption"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import { createSchool } from "../../platform/schools/schools.service"
import { eq } from "drizzle-orm"
import { verifyRazorpayPaymentSignature } from "@mmk/payment"
import { createHmac } from "node:crypto"

import { buildPaytmChecksum, verifyPaytmChecksum } from "./payment-providers/paytm.adapter"

let server: Server
let baseUrl = ""
const platformEmail = "mmkerp@gmail.com"

beforeAll(async () => {
  process.env.NODE_ENV = "test"
  process.env.POSTGRES_URL = resolveTestPostgresUrl(process.env)
  process.env.FEE_CREDENTIAL_ENCRYPTION_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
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
  const schoolCode = `FE-${Date.now().toString(36).toUpperCase()}`
  const host = `${schoolCode.toLowerCase()}.localhost:3001`
  const origin = `http://${host}`
  await createSchool(
    actor.id,
    {
      name: "Fee School",
      schoolCode,
      website: "",
      email: "office@fee.example",
      phone: "9840099902",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Kerala",
      city: "Kochi",
      postalCode: "682001",
      addressLine1: "1 Fee Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      commercialNotes: "",
      description: "",
      adminName: "Fee Admin",
      adminEmail: "fee-admin@example.edu",
      adminPhone: "9840099902",
      adminPassword: "FE-password-12",
      adminPasswordConfirm: "FE-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "fee-test" },
  )
  const login = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-mmk-school-host": host },
    body: JSON.stringify({ email: "fee-admin@example.edu", password: "FE-password-12" }),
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
    body: JSON.stringify({ newPassword: "FE-password-99", confirmPassword: "FE-password-99" }),
  })
  const relogin = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-mmk-school-host": host },
    body: JSON.stringify({ email: "fee-admin@example.edu", password: "FE-password-99" }),
  })
  cookie = cookiesFrom(relogin)
  csrf = csrfFrom(cookie)
  return { cookie, csrf, host, origin, schoolCode }
}

function headers(session: Awaited<ReturnType<typeof schoolSession>>) {
  return {
    cookie: session.cookie,
    origin: session.origin,
    "x-mmk-school-host": session.host,
    "x-csrf-token": decodeURIComponent(session.csrf),
    "content-type": "application/json",
  }
}

async function setupAcademicContext(h: Record<string, string>) {
  const yearRes = await fetch(`${baseUrl}/v1/school/academic-years`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      name: "2026–27",
      code: "FE26",
      startDate: "2026-04-01",
      endDate: "2027-03-31",
    }),
  })
  const yearId = ((await yearRes.json()) as { academicYear: { id: string } }).academicYear.id
  await fetch(`${baseUrl}/v1/school/academic-years/${yearId}/activate`, { method: "POST", headers: h, body: "{}" })
  const gradeRes = await fetch(`${baseUrl}/v1/school/grades`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "Class 1", code: "C1", displayOrder: 1 }),
  })
  const gradeId = ((await gradeRes.json()) as { grade: { id: string } }).grade.id
  const sectionRes = await fetch(`${baseUrl}/v1/school/sections`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ academicYearId: yearId, gradeId, name: "A", code: "A" }),
  })
  const sectionId = ((await sectionRes.json()) as { section: { id: string } }).section.id
  return { yearId, gradeId, sectionId }
}

test("fee head CRUD and tenant isolation", async () => {
  const sessionA = await schoolSession()
  const hA = headers(sessionA)
  const sessionB = await schoolSession()
  const hB = headers(sessionB)

  const create = await fetch(`${baseUrl}/v1/school/fees/heads`, {
    method: "POST",
    headers: hA,
    body: JSON.stringify({ name: "Tuition", code: "TUIT", category: "tuition" }),
  })
  expect(create.status).toBe(201)
  const headId = ((await create.json()) as { head: { id: string } }).head.id

  const alienGet = await fetch(`${baseUrl}/v1/school/fees/heads/${headId}`, { headers: hB })
  expect(alienGet.status).toBe(404)

  const patch = await fetch(`${baseUrl}/v1/school/fees/heads/${headId}`, {
    method: "PATCH",
    headers: hA,
    body: JSON.stringify({ description: "Annual tuition" }),
  })
  expect(patch.status).toBe(200)
})

test("fee structure, assignment, concession, offline payment", async () => {
  const session = await schoolSession()
  const h = headers(session)
  const { yearId, gradeId, sectionId } = await setupAcademicContext(h)

  const headRes = await fetch(`${baseUrl}/v1/school/fees/heads`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "General Fee", code: "GEN", category: "other" }),
  })
  const headId = ((await headRes.json()) as { head: { id: string } }).head.id

  const structureRes = await fetch(`${baseUrl}/v1/school/fees/structures`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      academicYearId: yearId,
      gradeId,
      sectionId,
      name: "Annual 2026",
      items: [{ feeHeadId: headId, amountRupees: "5000.00" }],
    }),
  })
  expect(structureRes.status).toBe(201)
  const structureId = ((await structureRes.json()) as { structure: { id: string } }).structure.id

  const studentRes = await fetch(`${baseUrl}/v1/school/students`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      firstName: "Ravi",
      lastName: "Kumar",
      dateOfBirth: "2016-05-01",
      addressLine1: "12 MG Road",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682001",
      country: "India",
      academicYearId: yearId,
      gradeId,
      sectionId,
      rollNumber: "1",
      guardians: [{ fullName: "Parent", relationshipType: "father", phone: "9840012345", isPrimary: true }],
    }),
  })
  expect(studentRes.status).toBe(201)
  const studentPayload = (await studentRes.json()) as {
    student: { id: string; placement: { enrollmentId: string } | null }
  }
  const enrollmentId = studentPayload.student.placement!.enrollmentId

  const assignRes = await fetch(`${baseUrl}/v1/school/fees/assignments`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      academicYearId: yearId,
      gradeId,
      sectionId,
      structureId,
      studentEnrollmentIds: [enrollmentId],
    }),
  })
  expect(assignRes.status).toBe(201)
  const assignmentId = ((await assignRes.json()) as { assignmentIds: string[] }).assignmentIds[0]

  const concessionRes = await fetch(`${baseUrl}/v1/school/fees/assignments/${assignmentId}/concessions`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      concessionType: "fixed",
      amountRupees: "500.00",
      reason: "Sibling discount",
    }),
  })
  expect(concessionRes.status).toBe(201)
  const afterConcession = (await concessionRes.json()) as { assignment: { payableTotalPaise: number; concessionTotalPaise: number } }
  expect(afterConcession.assignment.concessionTotalPaise).toBe(50000)
  expect(afterConcession.assignment.payableTotalPaise).toBe(450000)

  const paymentRes = await fetch(`${baseUrl}/v1/school/fees/collections/offline`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      assignmentId,
      amountRupees: "1000.00",
      paymentMethod: "cash",
    }),
  })
  expect(paymentRes.status).toBe(201)
  const paymentBody = (await paymentRes.json()) as {
    payment: { amountPaise: number }
    receipt: { receiptNumber: string }
  }
  expect(paymentBody.payment.amountPaise).toBe(100000)
  expect(paymentBody.receipt.receiptNumber).toMatch(/^FEE\//)
})

test("payment provider config encrypts secrets at rest", async () => {
  const session = await schoolSession()
  const h = headers(session)
  const save = await fetch(`${baseUrl}/v1/school/fees/payment-providers/paytm`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      merchantId: "MID12345",
      merchantKey: "staging-secret-key",
      environment: "staging",
    }),
  })
  expect(save.status).toBe(200)

  const { feePaymentProviderConfigs } = await import("../../../db/schema")
  const [config] = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(eq(feePaymentProviderConfigs.schoolId, (await getSchoolId(session.schoolCode))!))
    .limit(1)
  expect(config?.encryptedSecrets).toBeTruthy()
  const payload = (config?.encryptedSecrets as { merchantKey: EncryptedSecretPayload }).merchantKey
  expect(decryptSecret(payload)).toBe("staging-secret-key")
})

async function getSchoolId(schoolCode: string) {
  const { schools } = await import("../../../db/schema")
  const [row] = await getDb()
    .select({ id: schools.id })
    .from(schools)
    .where(eq(schools.schoolCode, schoolCode))
    .limit(1)
  return row?.id
}

test("paytm checksum verify rejects tampered callback", () => {
  const key = "test-merchant-key"
  const params = { ORDERID: "ONL-1", STATUS: "TXN_SUCCESS", MID: "MID123" }
  const checksum = buildPaytmChecksum(params, key)
  expect(verifyPaytmChecksum({ ...params, CHECKSUMHASH: checksum }, key)).toBe(true)
  expect(verifyPaytmChecksum({ ...params, STATUS: "TXN_FAILURE", CHECKSUMHASH: checksum }, key)).toBe(false)
})

test("razorpay payment signature rejects invalid signature", () => {
  const keySecret = "rzp_test_secret"
  const orderId = "order_test"
  const paymentId = "pay_test"
  const signature = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex")
  expect(verifyRazorpayPaymentSignature({ orderId, paymentId, signature, keySecret })).toBe(true)
  expect(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: "bad", keySecret })).toBe(false)
})