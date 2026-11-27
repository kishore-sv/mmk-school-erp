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
  const schoolCode = `TT-${Date.now().toString(36).toUpperCase()}`
  const host = `${schoolCode.toLowerCase()}.localhost:3001`
  const origin = `http://${host}`
  await createSchool(
    actor.id,
    {
      name: "Timetable School",
      schoolCode,
      website: "",
      email: "office@tt.example",
      phone: "9840099900",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Kerala",
      city: "Kochi",
      postalCode: "682001",
      addressLine1: "1 Academic Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      commercialNotes: "",
      description: "",
      adminName: "TT Admin",
      adminEmail: "tt-admin@example.edu",
      adminPhone: "9840099901",
      adminPassword: "TT-password-12",
      adminPasswordConfirm: "TT-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "timetable-test" },
  )
  const login = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-mmk-school-host": host },
    body: JSON.stringify({ email: "tt-admin@example.edu", password: "TT-password-12" }),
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
    body: JSON.stringify({ newPassword: "TT-password-99", confirmPassword: "TT-password-99" }),
  })
  const relogin = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-mmk-school-host": host },
    body: JSON.stringify({ email: "tt-admin@example.edu", password: "TT-password-99" }),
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

test("bell schedule creates teaching periods", async () => {
  const session = await schoolSession()
  const h = headers(session)
  const yearRes = await fetch(`${baseUrl}/v1/school/academic-years`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      name: "2026–27",
      code: "TT26",
      startDate: "2026-04-01",
      endDate: "2027-03-31",
    }),
  })
  const yearBody = (await yearRes.json()) as { academicYear: { id: string } }
  await fetch(`${baseUrl}/v1/school/academic-years/${yearBody.academicYear.id}/activate`, {
    method: "POST",
    headers: h,
    body: "{}",
  })
  const apply = await fetch(`${baseUrl}/v1/school/timetable/bell-schedule/apply`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      academicYearId: yearBody.academicYear.id,
      schoolStartTime: "8:00 AM",
      teachingDurationMinutes: 40,
      shortBreakMinutes: 10,
      lunchMinutes: 30,
      teachingPeriodCount: 6,
      lunchAfterPeriod: 3,
      shortBreakAfterPeriods: [2],
      confirm: true,
    }),
  })
  expect(apply.status).toBe(200)
  const periods = await fetch(
    `${baseUrl}/v1/school/timetable/periods?academicYearId=${yearBody.academicYear.id}`,
    { headers: { cookie: session.cookie, "x-mmk-school-host": session.host } },
  )
  const periodBody = (await periods.json()) as { periods: Array<{ periodType: string }> }
  expect(periodBody.periods.some((row) => row.periodType === "teaching")).toBe(true)
})

test("calendar holiday requires acknowledgement when classes exist", async () => {
  const session = await schoolSession()
  const h = headers(session)
  const yearRes = await fetch(`${baseUrl}/v1/school/academic-years`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "H26", code: "H26", startDate: "2026-04-01", endDate: "2027-03-31" }),
  })
  const yearBody = (await yearRes.json()) as { academicYear: { id: string } }
  await fetch(`${baseUrl}/v1/school/academic-years/${yearBody.academicYear.id}/activate`, {
    method: "POST",
    headers: h,
    body: "{}",
  })
  await fetch(`${baseUrl}/v1/school/timetable/bell-schedule/apply`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      academicYearId: yearBody.academicYear.id,
      schoolStartTime: "8:00 AM",
      teachingDurationMinutes: 40,
      shortBreakMinutes: 0,
      lunchMinutes: 0,
      teachingPeriodCount: 4,
      lunchAfterPeriod: 2,
      shortBreakAfterPeriods: [],
      confirm: true,
    }),
  })
  const grade = await fetch(`${baseUrl}/v1/school/grades`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "Class 8", code: "C8" }),
  })
  const gradeBody = (await grade.json()) as { grade: { id: string } }
  const section = await fetch(`${baseUrl}/v1/school/sections`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      academicYearId: yearBody.academicYear.id,
      gradeId: gradeBody.grade.id,
      name: "A",
      code: "A",
    }),
  })
  const sectionBody = (await section.json()) as { section: { id: string } }
  const subject = await fetch(`${baseUrl}/v1/school/subjects`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "Math", code: "MATH8", classification: "theory" }),
  })
  const subjectBody = (await subject.json()) as { subject: { id: string } }
  const room = await fetch(`${baseUrl}/v1/school/timetable/rooms`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "Room A", code: "RA" }),
  })
  const roomBody = (await room.json()) as { room: { id: string } }
  const periods = await fetch(
    `${baseUrl}/v1/school/timetable/periods?academicYearId=${yearBody.academicYear.id}`,
    { headers: { cookie: session.cookie, "x-mmk-school-host": session.host } },
  )
  const periodBody = (await periods.json()) as { periods: Array<{ id: string; periodType: string }> }
  const period = periodBody.periods.find((row) => row.periodType === "teaching")!
  const teacher = await fetch(`${baseUrl}/v1/school/teachers`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      firstName: "Ramesh",
      lastName: "Kumar",
      designation: "Teacher",
      joiningDate: "2026-04-01",
      workEmail: `ramesh-${Date.now()}@example.edu`,
      addressLine1: "1 St",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682001",
      country: "India",
      subjectAssignments: [
        {
          academicYearId: yearBody.academicYear.id,
          subjectId: subjectBody.subject.id,
          gradeId: gradeBody.grade.id,
          sectionId: sectionBody.section.id,
        },
      ],
    }),
  })
  const teacherBody = (await teacher.json()) as { teacher: { id: string } }
  const entry = await fetch(`${baseUrl}/v1/school/timetable/entries`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      academicYearId: yearBody.academicYear.id,
      sectionId: sectionBody.section.id,
      subjectId: subjectBody.subject.id,
      teacherId: teacherBody.teacher.id,
      roomId: roomBody.room.id,
      periodId: period.id,
      schedule: "date",
      date: "2026-11-27",
    }),
  })
  expect(entry.status).toBe(201)
  const holidayBlock = await fetch(`${baseUrl}/v1/school/calendar/entries`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      kind: "holiday",
      title: "Annual Day",
      startDate: "2026-11-27",
      endDate: "2026-11-27",
      allDay: true,
    }),
  })
  expect(holidayBlock.status).toBe(409)
  const holidayOk = await fetch(`${baseUrl}/v1/school/calendar/entries`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      kind: "holiday",
      title: "Annual Day",
      startDate: "2026-11-27",
      endDate: "2026-11-27",
      allDay: true,
      timetableResolution: "acknowledge",
    }),
  })
  expect(holidayOk.status).toBe(201)
  const effective = await fetch(
    `${baseUrl}/v1/school/timetable/effective?academicYearId=${yearBody.academicYear.id}&from=2026-11-23&to=2026-11-29&sectionId=${sectionBody.section.id}`,
    { headers: { cookie: session.cookie, "x-mmk-school-host": session.host } },
  )
  const effectiveBody = (await effective.json()) as {
    days: Array<{ date: string; holiday: { title: string } | null }>
  }
  const day = effectiveBody.days.find((row) => row.date === "2026-11-27")
  expect(day?.holiday?.title).toBe("Annual Day")
})

async function bootstrapTimetableSchool(session: Awaited<ReturnType<typeof schoolSession>>) {
  const h = headers(session)
  const yearRes = await fetch(`${baseUrl}/v1/school/academic-years`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "MV26", code: `MV${Date.now().toString(36)}`, startDate: "2026-04-01", endDate: "2027-03-31" }),
  })
  const yearBody = (await yearRes.json()) as { academicYear: { id: string } }
  await fetch(`${baseUrl}/v1/school/academic-years/${yearBody.academicYear.id}/activate`, {
    method: "POST",
    headers: h,
    body: "{}",
  })
  await fetch(`${baseUrl}/v1/school/timetable/bell-schedule/apply`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      academicYearId: yearBody.academicYear.id,
      schoolStartTime: "8:00 AM",
      teachingDurationMinutes: 40,
      shortBreakMinutes: 0,
      lunchMinutes: 0,
      teachingPeriodCount: 4,
      lunchAfterPeriod: 2,
      shortBreakAfterPeriods: [],
      confirm: true,
    }),
  })
  const grade = await fetch(`${baseUrl}/v1/school/grades`, { method: "POST", headers: h, body: JSON.stringify({ name: "Class 8", code: "C8M" }) })
  const gradeBody = (await grade.json()) as { grade: { id: string } }
  const section = await fetch(`${baseUrl}/v1/school/sections`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ academicYearId: yearBody.academicYear.id, gradeId: gradeBody.grade.id, name: "A", code: "A" }),
  })
  const sectionBody = (await section.json()) as { section: { id: string } }
  const subject = await fetch(`${baseUrl}/v1/school/subjects`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "Math", code: "MATHMV", classification: "theory" }),
  })
  const subjectBody = (await subject.json()) as { subject: { id: string } }
  const room = await fetch(`${baseUrl}/v1/school/timetable/rooms`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ name: "Room M", code: "RM" }),
  })
  const roomBody = (await room.json()) as { room: { id: string } }
  const periods = await fetch(
    `${baseUrl}/v1/school/timetable/periods?academicYearId=${yearBody.academicYear.id}`,
    { headers: { cookie: session.cookie, "x-mmk-school-host": session.host } },
  )
  const periodBody = (await periods.json()) as { periods: Array<{ id: string; periodType: string; periodNumber: number | null }> }
  const period1 = periodBody.periods.find((row) => row.periodType === "teaching" && row.periodNumber === 1)!
  const period2 = periodBody.periods.find((row) => row.periodType === "teaching" && row.periodNumber === 2)!
  const teacher = await fetch(`${baseUrl}/v1/school/teachers`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      firstName: "Priya",
      lastName: "Nair",
      designation: "Teacher",
      joiningDate: "2026-04-01",
      workEmail: `priya-${Date.now()}@example.edu`,
      addressLine1: "1 St",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682001",
      country: "India",
      subjectAssignments: [
        {
          academicYearId: yearBody.academicYear.id,
          subjectId: subjectBody.subject.id,
          gradeId: gradeBody.grade.id,
          sectionId: sectionBody.section.id,
        },
      ],
    }),
  })
  const teacherBody = (await teacher.json()) as { teacher: { id: string } }
  return {
    h,
    yearId: yearBody.academicYear.id,
    gradeId: gradeBody.grade.id,
    sectionId: sectionBody.section.id,
    subjectId: subjectBody.subject.id,
    roomId: roomBody.room.id,
    teacherId: teacherBody.teacher.id,
    period1,
    period2,
    session,
  }
}

test("occurrence move keeps other Mondays on the weekly schedule", async () => {
  const session = await schoolSession()
  const ctx = await bootstrapTimetableSchool(session)
  const entry = await fetch(`${baseUrl}/v1/school/timetable/entries`, {
    method: "POST",
    headers: ctx.h,
    body: JSON.stringify({
      academicYearId: ctx.yearId,
      sectionId: ctx.sectionId,
      subjectId: ctx.subjectId,
      teacherId: ctx.teacherId,
      roomId: ctx.roomId,
      periodId: ctx.period1.id,
      schedule: "weekly",
      dayOfWeek: 1,
    }),
  })
  expect(entry.status).toBe(201)
  const entryBody = (await entry.json()) as { entry: { revision: number; id: string } }
  const move = await fetch(`${baseUrl}/v1/school/timetable/entries/${entryBody.entry.id}/move`, {
    method: "POST",
    headers: ctx.h,
    body: JSON.stringify({
      scope: "occurrence",
      occurrenceDate: "2026-11-30",
      fromPeriodId: ctx.period1.id,
      targetDate: "2026-12-01",
      targetPeriodId: ctx.period2.id,
      revision: entryBody.entry.revision,
    }),
  })
  expect(move.status).toBe(200)
  const effective = await fetch(
    `${baseUrl}/v1/school/timetable/effective?academicYearId=${ctx.yearId}&from=2026-11-30&to=2026-12-14&sectionId=${ctx.sectionId}`,
    { headers: { cookie: session.cookie, "x-mmk-school-host": session.host } },
  )
  const body = (await effective.json()) as {
    days: Array<{ date: string; slots: Array<{ periodId: string; cards: Array<{ entryId: string; subjectName: string }> }> }>
  }
  const mondayAfter = body.days.find((row) => row.date === "2026-12-07")
  const mondaySlot = mondayAfter?.slots.find((row) => row.periodId === ctx.period1.id)
  expect(mondaySlot?.cards.some((card) => card.entryId === entryBody.entry.id && card.subjectName === "Math")).toBe(true)
  const movedDay = body.days.find((row) => row.date === "2026-12-01")
  const tuesdaySlot = movedDay?.slots.find((row) => row.periodId === ctx.period2.id)
  expect(tuesdaySlot?.cards.some((card) => card.entryId === entryBody.entry.id)).toBe(true)
  const originMonday = body.days.find((row) => row.date === "2026-11-30")
  const originSlot = originMonday?.slots.find((row) => row.periodId === ctx.period1.id)
  expect(originSlot?.cards.length ?? 0).toBe(0)
})

test("teacher double booking is rejected", async () => {
  const session = await schoolSession()
  const ctx = await bootstrapTimetableSchool(session)
  const sectionB = await fetch(`${baseUrl}/v1/school/sections`, {
    method: "POST",
    headers: ctx.h,
    body: JSON.stringify({ academicYearId: ctx.yearId, gradeId: ctx.gradeId, name: "B", code: "B" }),
  })
  const sectionBBody = (await sectionB.json()) as { section: { id: string } }
  await fetch(`${baseUrl}/v1/school/teachers/${ctx.teacherId}`, {
    method: "PATCH",
    headers: ctx.h,
    body: JSON.stringify({
      subjectAssignments: [
        {
          academicYearId: ctx.yearId,
          subjectId: ctx.subjectId,
          gradeId: ctx.gradeId,
          sectionId: ctx.sectionId,
        },
        {
          academicYearId: ctx.yearId,
          subjectId: ctx.subjectId,
          gradeId: ctx.gradeId,
          sectionId: sectionBBody.section.id,
        },
      ],
    }),
  })
  const first = await fetch(`${baseUrl}/v1/school/timetable/entries`, {
    method: "POST",
    headers: ctx.h,
    body: JSON.stringify({
      academicYearId: ctx.yearId,
      sectionId: ctx.sectionId,
      subjectId: ctx.subjectId,
      teacherId: ctx.teacherId,
      roomId: ctx.roomId,
      periodId: ctx.period1.id,
      schedule: "date",
      date: "2026-11-27",
    }),
  })
  expect(first.status).toBe(201)
  const second = await fetch(`${baseUrl}/v1/school/timetable/entries`, {
    method: "POST",
    headers: ctx.h,
    body: JSON.stringify({
      academicYearId: ctx.yearId,
      sectionId: sectionBBody.section.id,
      subjectId: ctx.subjectId,
      teacherId: ctx.teacherId,
      roomId: ctx.roomId,
      periodId: ctx.period1.id,
      schedule: "date",
      date: "2026-11-27",
    }),
  })
  expect(second.status).toBe(409)
  const errBody = (await second.json()) as { error: { code: string } }
  expect(errBody.error.code).toBe("TIMETABLE_CONFLICT")
})