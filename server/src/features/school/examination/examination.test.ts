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
  const schoolCode = `EX-${Date.now().toString(36).toUpperCase()}`
  const host = `${schoolCode.toLowerCase()}.localhost:3001`
  const origin = `http://${host}`
  await createSchool(
    actor.id,
    {
      name: "Exam School",
      schoolCode,
      website: "",
      email: "office@ex.example",
      phone: "9840099901",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Kerala",
      city: "Kochi",
      postalCode: "682001",
      addressLine1: "1 Exam Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      commercialNotes: "",
      description: "",
      adminName: "Exam Admin",
      adminEmail: "exam-admin@example.edu",
      adminPhone: "9840099901",
      adminPassword: "EX-password-12",
      adminPasswordConfirm: "EX-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "exam-test" },
  )
  const login = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-mmk-school-host": host },
    body: JSON.stringify({ email: "exam-admin@example.edu", password: "EX-password-12" }),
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
    body: JSON.stringify({ newPassword: "EX-password-99", confirmPassword: "EX-password-99" }),
  })
  const relogin = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-mmk-school-host": host },
    body: JSON.stringify({ email: "exam-admin@example.edu", password: "EX-password-99" }),
  })
  cookie = cookiesFrom(relogin)
  csrf = csrfFrom(cookie)
  return { cookie, csrf, host, origin }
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

test("structure and examination endpoints enforce publication guards", async () => {
  const session = await schoolSession()
  const h = headers(session)
  const yearRes = await fetch(`${baseUrl}/v1/school/academic-years`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      name: "2026–27",
      code: "EX26",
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
  const subjectRes = await fetch(`${baseUrl}/v1/school/subjects`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "Mathematics", code: "MATH", category: "mathematics" }),
  })
  const subjectId = ((await subjectRes.json()) as { subject: { id: string } }).subject.id

  const entryRes = await fetch(`${baseUrl}/v1/school/examination/structure-entries`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      academicYearId: yearId,
      gradeId,
      sectionId,
      name: "FA-1",
      displayOrder: 1,
    }),
  })
  expect(entryRes.status).toBe(201)
  const entryId = ((await entryRes.json()) as { id: string }).id

  await fetch(`${baseUrl}/v1/school/examination/structure-entries/${entryId}/subjects`, {
    method: "PUT",
    headers: h,
    body: JSON.stringify({ subjects: [{ subjectId, maxMarks: 50, passingMarks: 17 }] }),
  })

  const examRes = await fetch(`${baseUrl}/v1/school/examination/instances`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ academicYearId: yearId, gradeId, sectionId, structureEntryId: entryId }),
  })
  expect(examRes.status).toBe(201)
  const examinationId = ((await examRes.json()) as { examination: { id: string } }).examination.id

  const openMarks = await fetch(`${baseUrl}/v1/school/examination/instances/${examinationId}`, {
    method: "PATCH",
    headers: h,
    body: JSON.stringify({ status: "marks_entry_open" }),
  })
  expect(openMarks.status).toBe(200)

  const publishBlocked = await fetch(`${baseUrl}/v1/school/examination/instances/${examinationId}/publish`, {
    method: "POST",
    headers: h,
    body: "{}",
  })
  expect(publishBlocked.status).toBeGreaterThanOrEqual(400)
})