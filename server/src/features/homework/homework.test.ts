import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import type { ResolvedSchool } from "../../middleware/tenant-host"
import { and, eq } from "drizzle-orm"

import { createApp } from "../../app"
import { getDb, resetDbForTests } from "../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../db/postgres-test"
import {
  grades,
  schoolAdminAccounts,
  schools,
  staffProfiles,
  studentEnrollments,
  students,
  subjects,
  sections,
  academicYears,
  teacherSectionAssignments,
  teacherSubjectAssignments,
} from "../../db/schema"
import { assertTeacherCanManageHomework } from "./homework-authorization"
import * as homework from "./homework.service"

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

async function seedHomeworkFixture() {
  const db = getDb()
  const [school] = await db.select().from(schools).where(eq(schools.status, "active")).limit(1)
  if (!school) {
    throw new Error("Missing school")
  }
  const [year] = await db
    .insert(academicYears)
    .values({
      schoolId: school.id,
      name: "HW Test Year",
      code: `HWY${Date.now()}`,
      startDate: "2026-04-01",
      endDate: "2027-03-31",
      status: "active",
    })
    .returning()
  const [grade] = await db
    .insert(grades)
    .values({ schoolId: school.id, name: "Class 5", code: `C5${Date.now()}`, displayOrder: 5 })
    .returning()
  const [section] = await db
    .insert(sections)
    .values({
      schoolId: school.id,
      academicYearId: year!.id,
      gradeId: grade!.id,
      name: "A",
      code: "A",
    })
    .returning()
  const [math, english] = await db
    .insert(subjects)
    .values([
      { schoolId: school.id, name: "Mathematics", code: `MAT${Date.now()}` },
      { schoolId: school.id, name: "English", code: `ENG${Date.now()}` },
    ])
    .returning()
  const [teacher] = await db
    .insert(staffProfiles)
    .values({
      schoolId: school.id,
      employeeId: `EMP${Date.now()}`,
      staffNumber: `ST${Date.now()}`,
      firstName: "Math",
      lastName: "Teacher",
      displayName: "Math Teacher",
      designation: "Teacher",
      joiningDate: "2026-04-01",
      workEmail: `math${Date.now()}@example.edu`,
      addressLine1: "1 School Road",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682001",
      country: "India",
    })
    .returning()
  await db.insert(teacherSubjectAssignments).values({
    schoolId: school.id,
    staffId: teacher!.id,
    academicYearId: year!.id,
    subjectId: math!.id,
    gradeId: grade!.id,
    sectionId: section!.id,
  })
  await db.insert(teacherSectionAssignments).values({
    schoolId: school.id,
    staffId: teacher!.id,
    academicYearId: year!.id,
    gradeId: grade!.id,
    sectionId: section!.id,
  })
  const [student] = await db
    .insert(students)
    .values({
      schoolId: school.id,
      firstName: "Kishore",
      lastName: "Student",
      displayName: "Kishore Student",
      studentNumber: `SN${Date.now()}`,
      admissionNumber: `ADM${Date.now()}`,
      dateOfBirth: "2015-01-01",
      gender: "male",
      addressLine1: "2 Road",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682001",
      country: "India",
    })
    .returning()
  await db.insert(studentEnrollments).values({
    schoolId: school.id,
    studentId: student!.id,
    academicYearId: year!.id,
    gradeId: grade!.id,
    sectionId: section!.id,
    rollNumber: "1",
    status: "active",
  })
  const [createdAdmin] = await db
    .insert(schoolAdminAccounts)
    .values({
      schoolId: school.id,
      fullName: "Homework Test Admin",
      email: `hw-admin-${Date.now()}@example.edu`,
      phone: "9800000001",
      passwordHash: "test-hash",
      status: "active",
    })
    .returning()
  const adminId = createdAdmin!.id
  return {
    school,
    year: year!,
    grade: grade!,
    section: section!,
    math: math!,
    english: english!,
    teacher: teacher!,
    student: student!,
    adminId,
  }
}

test("teacher can assign authorised subject and section", async () => {
  const fx = await seedHomeworkFixture()
  await expect(
    assertTeacherCanManageHomework(fx.school.id, fx.teacher.id, {
      academicYearId: fx.year.id,
      gradeId: fx.grade.id,
      sectionId: fx.section.id,
      subjectId: fx.math.id,
    }),
  ).resolves.toBeUndefined()
})

test("teacher cannot assign unassigned subject", async () => {
  const fx = await seedHomeworkFixture()
  let rejected = false
  try {
    await assertTeacherCanManageHomework(fx.school.id, fx.teacher.id, {
      academicYearId: fx.year.id,
      gradeId: fx.grade.id,
      sectionId: fx.section.id,
      subjectId: fx.english.id,
    })
  } catch {
    rejected = true
  }
  expect(rejected).toBe(true)
})

test("admin can create multiple subject homework on same day", async () => {
  const fx = await seedHomeworkFixture()
  const school = {
    id: fx.school.id,
    tenantId: fx.school.tenantId,
    schoolCode: fx.school.schoolCode,
    name: fx.school.name,
    status: fx.school.status,
  } as ResolvedSchool
  const date = "2026-12-03"
  const first = await homework.createHomeworkAdmin(school, fx.adminId, {
    academicYearId: fx.year.id,
    gradeId: fx.grade.id,
    sectionId: fx.section.id,
    subjectId: fx.math.id,
    title: "Exercise 4.2",
    description: "Questions 1-10",
    homeworkDate: date,
    status: "published",
  }, {})
  const second = await homework.createHomeworkAdmin(school, fx.adminId, {
    academicYearId: fx.year.id,
    gradeId: fx.grade.id,
    sectionId: fx.section.id,
    subjectId: fx.english.id,
    title: "Chapter 5 summary",
    description: "Read and summarise",
    homeworkDate: date,
    status: "published",
  }, {})
  expect(first.id).not.toBe(second.id)
  const listed = await homework.listHomeworkForDay(school, {
    academicYearId: fx.year.id,
    gradeId: fx.grade.id,
    sectionId: fx.section.id,
    date,
    publishedOnly: true,
  })
  expect(listed.length).toBe(2)
})

test("student view hides draft homework", async () => {
  const fx = await seedHomeworkFixture()
  const school = {
    id: fx.school.id,
    tenantId: fx.school.tenantId,
    schoolCode: fx.school.schoolCode,
    name: fx.school.name,
    status: fx.school.status,
  } as ResolvedSchool
  const date = "2026-12-04"
  await homework.createHomeworkAdmin(school, fx.adminId, {
    academicYearId: fx.year.id,
    gradeId: fx.grade.id,
    sectionId: fx.section.id,
    subjectId: fx.math.id,
    title: "Draft only",
    description: "Not visible",
    homeworkDate: date,
    status: "draft",
  }, {})
  const published = await homework.listHomeworkForDay(school, {
    academicYearId: fx.year.id,
    gradeId: fx.grade.id,
    sectionId: fx.section.id,
    date,
    publishedOnly: true,
  })
  expect(published.length).toBe(0)
})

test("archiving preserves record but removes from active student list", async () => {
  const fx = await seedHomeworkFixture()
  const school = {
    id: fx.school.id,
    tenantId: fx.school.tenantId,
    schoolCode: fx.school.schoolCode,
    name: fx.school.name,
    status: fx.school.status,
  } as ResolvedSchool
  const date = "2026-12-05"
  const row = await homework.createHomeworkAdmin(school, fx.adminId, {
    academicYearId: fx.year.id,
    gradeId: fx.grade.id,
    sectionId: fx.section.id,
    subjectId: fx.math.id,
    title: "Archive me",
    description: "Body",
    homeworkDate: date,
    status: "published",
  }, {})
  await homework.archiveHomeworkAdmin(school, fx.adminId, row.id, {})
  const active = await homework.listHomeworkForDay(school, {
    academicYearId: fx.year.id,
    gradeId: fx.grade.id,
    sectionId: fx.section.id,
    date,
    publishedOnly: true,
  })
  expect(active.length).toBe(0)
  const withArchived = await homework.listHomeworkForDay(school, {
    academicYearId: fx.year.id,
    gradeId: fx.grade.id,
    sectionId: fx.section.id,
    date,
    includeArchived: true,
  })
  expect(withArchived.some((item) => item.id === row.id && item.status === "archived")).toBe(true)
})