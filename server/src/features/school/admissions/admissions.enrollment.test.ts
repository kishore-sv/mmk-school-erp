import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { academicYears, grades, parentProfiles, sections } from "../../../db/schema"
import { createSchool } from "../../platform/schools/schools.service"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import * as applicationService from "./admission-applications.service"
import * as enrollmentService from "./admission-enrollment.service"

let server: Server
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
})

afterAll(() => {
  server.close()
})

test("enroll accepted admission application into student record", async () => {
  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()
  const schoolCode = `enr${Date.now().toString(36)}`
  const school = await createSchool(
    actor!.id,
    {
      name: "Enrollment School",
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
      adminName: "Enrollment Admin",
      adminEmail: `admin+${schoolCode}@example.edu`,
      adminPhone: "9840011102",
      adminPassword: "Correct-horse-12",
      adminPasswordConfirm: "Correct-horse-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "enrollment-test" },
  )

  const db = getDb()
  const [year] = await db
    .insert(academicYears)
    .values({
      schoolId: school.id,
      name: "2026-27",
      code: "AY2627",
      startDate: "2026-04-01",
      endDate: "2027-03-31",
      status: "active",
    })
    .returning()
  const [grade] = await db
    .insert(grades)
    .values({ schoolId: school.id, name: "Grade 2", code: "G2", sortOrder: 2 })
    .returning()
  const [section] = await db
    .insert(sections)
    .values({
      schoolId: school.id,
      academicYearId: year!.id,
      gradeId: grade!.id,
      name: "A",
      code: "A",
      studentCapacity: 2,
    })
    .returning()

  const [parent] = await db
    .insert(parentProfiles)
    .values({
      schoolId: school.id,
      fullName: "Parent One",
      phone: "9876500011",
      email: `parent+${schoolCode}@example.edu`,
    })
    .returning()

  const resolved = await import("../../../middleware/tenant-host").then((m) => m.resolveSchoolByCode(schoolCode))
  expect(resolved).not.toBeNull()
  const meta = { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "enrollment-test" }
  const adminId = school.initialAdmin.id

  const { id: applicationId } = await db
    .insert((await import("../../../db/schema")).admissionApplications)
    .values({
      schoolId: school.id,
      applicationNumber: "APP-ENR-01",
      status: "accepted",
      academicYearId: year!.id,
      gradeId: grade!.id,
      applicantFirstName: "Anya",
      applicantLastName: "Patel",
      dateOfBirth: "2017-06-01",
      addressLine1: "12 Main St",
      city: "Chennai",
      state: "Tamil Nadu",
      postalCode: "600001",
      parentEmail: parent!.email,
      parentPhone: parent!.phone,
      acceptedAt: new Date(),
    })
    .returning()
    .then((rows) => rows[0]!)

  const detail = await applicationService.getApplicationDetail(resolved!, applicationId)
  expect(detail.status).toBe("accepted")

  const enrolled = await enrollmentService.enrollFromApplication(
    resolved!,
    adminId,
    applicationId,
    {
      expectedStatusVersion: detail.statusVersion,
      clientSubmitKey: "enroll-key-001",
      academicYearId: year!.id,
      gradeId: grade!.id,
      sectionId: section!.id,
      rollNumber: "12",
      admissionNumber: "ADM-2026-001",
      parentProfileId: parent!.id,
      relationshipType: "mother",
      enableStudentPortal: true,
      enableParentPortal: true,
    },
    meta,
  )
  expect(enrolled.student.admissionNumber).toBe("ADM-2026-001")

  await expect(
    enrollmentService.enrollFromApplication(
      resolved!,
      adminId,
      applicationId,
      {
        expectedStatusVersion: 99,
        academicYearId: year!.id,
        gradeId: grade!.id,
        sectionId: section!.id,
        rollNumber: "13",
        parentProfileId: parent!.id,
        relationshipType: "mother",
        enableStudentPortal: false,
        enableParentPortal: false,
      },
      meta,
    ),
  ).rejects.toMatchObject({ code: "ALREADY_ENROLLED" })

  const idempotent = await enrollmentService.enrollFromApplication(
    resolved!,
    adminId,
    applicationId,
    {
      expectedStatusVersion: detail.statusVersion,
      clientSubmitKey: "enroll-key-001",
      academicYearId: year!.id,
      gradeId: grade!.id,
      sectionId: section!.id,
      rollNumber: "12",
      parentProfileId: parent!.id,
      relationshipType: "mother",
      enableStudentPortal: true,
      enableParentPortal: true,
    },
    meta,
  )
  expect(idempotent.student.id).toBe(enrolled.student.id)

  const pending = await applicationService.listApplications(resolved!, {
    page: 1,
    pageSize: 20,
    status: ["accepted"],
  })
  expect(pending.items.some((row) => row.id === applicationId)).toBe(false)

  const activity = await enrollmentService.listEnrollmentActivity(resolved!, { page: 1, pageSize: 20 })
  expect(activity.items.some((row) => row.kind === "enrollment_completed")).toBe(true)
})