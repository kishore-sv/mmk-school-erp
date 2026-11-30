import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { schoolAdminAccounts } from "../../../db/schema"
import { findUserByEmail } from "../../platform/auth/auth.repository"
import { createSchool } from "../../platform/schools/schools.service"

let server: Server
let baseUrl = ""
const platformEmail = "mmkerp@gmail.com"
let schoolHost = ""
let schoolCookies = ""
let schoolCsrf = ""
let otherSchoolHost = ""
let otherCookies = ""
let otherCsrf = ""
let readOnlyCookies = ""
let readOnlyCsrf = ""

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

  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).toBeTruthy()
  const codeA = `TR-${Date.now().toString(36).toUpperCase()}`
  const codeB = `TRB-${Date.now().toString(36).toUpperCase()}`
  await createSchool(
    actor!.id,
    {
      name: "Transport A",
      schoolCode: codeA,
      website: "",
      email: "office-a@example.edu",
      phone: "9840011001",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      postalCode: "560001",
      addressLine1: "1 A Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      adminName: "Transport Admin",
      adminEmail: "transport-a@example.edu",
      adminPhone: "9840011002",
      adminPassword: "TR-password-12",
      adminPasswordConfirm: "TR-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "transport-test-a" },
  )
  await createSchool(
    actor!.id,
    {
      name: "Transport B",
      schoolCode: codeB,
      website: "",
      email: "office-b@example.edu",
      phone: "9840011003",
      schoolType: "k12",
      board: "",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      postalCode: "560002",
      addressLine1: "2 B Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: "10.00",
      billingFrequency: "monthly",
      subscriptionStart: "2026-04-01",
      subscriptionEnd: "2027-03-31",
      adminName: "Transport B Admin",
      adminEmail: "transport-b@example.edu",
      adminPhone: "9840011004",
      adminPassword: "TR-password-12",
      adminPasswordConfirm: "TR-password-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "transport-test-b" },
  )

  schoolHost = `${codeA.toLowerCase()}.localhost:3001`
  otherSchoolHost = `${codeB.toLowerCase()}.localhost:3001`
  const db = getDb()
  await db
    .update(schoolAdminAccounts)
    .set({ mustChangePassword: false })
    .where(
      eq(schoolAdminAccounts.email, "transport-a@example.edu"),
    )
  await db
    .update(schoolAdminAccounts)
    .set({ mustChangePassword: false })
    .where(eq(schoolAdminAccounts.email, "transport-b@example.edu"))

  const loginA = await schoolFetch("/auth/login", schoolHost, {
    method: "POST",
    body: JSON.stringify({ email: "transport-a@example.edu", password: "TR-password-12" }),
  })
  schoolCookies = cookiesFrom(loginA)
  schoolCsrf = csrfFrom(schoolCookies)!

  const loginB = await schoolFetch("/auth/login", otherSchoolHost, {
    method: "POST",
    body: JSON.stringify({ email: "transport-b@example.edu", password: "TR-password-12" }),
  })
  otherCookies = cookiesFrom(loginB)
  otherCsrf = csrfFrom(otherCookies)!
})

afterAll(() => {
  server.close()
})

function cookiesFrom(response: Response): string {
  const list = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : []
  return list.map((cookie) => cookie.split(";")[0]).join("; ")
}

function csrfFrom(cookie: string): string | null {
  return (
    cookie
      .split("; ")
      .find((part) => part.startsWith("mmk_school_csrf="))
      ?.slice("mmk_school_csrf=".length) ?? null
  )
}

async function schoolFetch(
  path: string,
  host: string,
  init: RequestInit & { auth?: boolean } = {},
) {
  const headers = new Headers(init.headers)
  headers.set("content-type", "application/json")
  headers.set("x-mmk-school-host", host)
  headers.set("origin", "http://localhost:3001")
  if (init.auth !== false) {
    if (host === schoolHost) {
      headers.set("cookie", schoolCookies)
      if (schoolCsrf && init.method && init.method !== "GET") {
        headers.set("x-csrf-token", schoolCsrf)
      }
    } else {
      headers.set("cookie", otherCookies)
      if (otherCsrf && init.method && init.method !== "GET") {
        headers.set("x-csrf-token", otherCsrf)
      }
    }
  }
  return fetch(`${baseUrl}/v1/school${path}`, { ...init, headers })
}

async function createReadOnlyRole() {
  const roleRes = await schoolFetch("/admin-roles", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      name: "Transport Reader",
      description: "Read transport only",
      permissions: [
        { resourceKey: "transport.routes", read: true, write: false },
        { resourceKey: "transport.vehicles", read: true, write: false },
      ],
      actions: [],
    }),
  })
  expect(roleRes.status).toBe(201)
  const roleBody = (await roleRes.json()) as { role: { id: string } }
  const adminRes = await schoolFetch("/admins", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      fullName: "Transport Reader",
      email: `transport-reader-${Date.now()}@example.edu`,
      roleId: roleBody.role.id,
      initialPassword: "Reader-pass-12",
    }),
  })
  expect(adminRes.status).toBe(201)
  const adminBody = (await adminRes.json()) as { admin: { email: string } }
  const login = await schoolFetch("/auth/login", schoolHost, {
    method: "POST",
    body: JSON.stringify({ email: adminBody.admin.email, password: "Reader-pass-12" }),
  })
  readOnlyCookies = cookiesFrom(login)
  readOnlyCsrf = csrfFrom(readOnlyCookies)!
}

test("vehicle and route CRUD with schedules and validation", async () => {
  const vehicleRes = await schoolFetch("/transport/vehicles", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      registrationNumber: "ka 04 ab 1234",
      vehicleType: "bus",
      seatingCapacity: 40,
      vehicleName: "Bus 01",
    }),
  })
  expect(vehicleRes.status).toBe(201)
  const vehicleBody = (await vehicleRes.json()) as { vehicle: { id: string; registrationNumber: string } }
  expect(vehicleBody.vehicle.registrationNumber).toBe("KA 04 AB 1234")

  const dupVehicle = await schoolFetch("/transport/vehicles", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      registrationNumber: "KA 04 AB 1234",
      vehicleType: "bus",
      seatingCapacity: 30,
    }),
  })
  expect(dupVehicle.status).toBe(409)

  const badCap = await schoolFetch("/transport/vehicles", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      registrationNumber: "KA 99 ZZ 9999",
      vehicleType: "van",
      seatingCapacity: 0,
    }),
  })
  expect(badCap.status).toBe(400)

  const routeRes = await schoolFetch("/transport/routes", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      routeName: "Yelahanka Route",
      routeCode: "YEL-A",
      vehicleId: vehicleBody.vehicle.id,
      driverName: "Ramesh Kumar",
      driverMobile: "9876543210",
      schedules: [
        {
          scheduleType: "morning_pickup",
          stops: [
            { stopName: "Stop A", arrivalTime: "7:00 AM", sequence: 1 },
            { stopName: "School", arrivalTime: "8:00 AM", sequence: 2 },
          ],
        },
      ],
    }),
  })
  expect(routeRes.status).toBe(201)
  const routeBody = (await routeRes.json()) as { route: { id: string; schedules: { scheduleType: string }[] } }
  expect(routeBody.route.schedules).toHaveLength(1)

  const dupCode = await schoolFetch("/transport/routes", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      routeName: "Duplicate",
      routeCode: "YEL-A",
      schedules: [{ scheduleType: "morning_pickup", stops: [{ stopName: "X", arrivalTime: "7:00 AM", sequence: 1 }] }],
    }),
  })
  expect(dupCode.status).toBe(409)

  const badTimes = await schoolFetch("/transport/routes", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      routeName: "Bad Times",
      routeCode: "BAD-T",
      schedules: [
        {
          scheduleType: "morning_pickup",
          stops: [
            { stopName: "Stop A", arrivalTime: "7:30 AM", sequence: 1 },
            { stopName: "Stop B", arrivalTime: "7:15 AM", sequence: 2 },
          ],
        },
      ],
    }),
  })
  expect(badTimes.status).toBe(400)

  const afternoonRes = await schoolFetch(`/transport/routes/${routeBody.route.id}`, schoolHost, {
    method: "PATCH",
    body: JSON.stringify({
      schedules: [
        {
          scheduleType: "morning_pickup",
          stops: [
            { stopName: "Stop A", arrivalTime: "7:00 AM", sequence: 1 },
            { stopName: "School", arrivalTime: "8:00 AM", sequence: 2 },
          ],
        },
        {
          scheduleType: "afternoon_drop",
          stops: [
            { stopName: "School", arrivalTime: "3:30 PM", sequence: 1 },
            { stopName: "Stop A", arrivalTime: "4:30 PM", sequence: 2 },
          ],
        },
      ],
    }),
  })
  expect(afternoonRes.status).toBe(200)
  const afternoonBody = (await afternoonRes.json()) as { route: { schedules: unknown[] } }
  expect(afternoonBody.route.schedules).toHaveLength(2)

  const dupSchedule = await schoolFetch("/transport/routes", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      routeName: "Dup schedule",
      routeCode: "DUP-S",
      schedules: [
        { scheduleType: "morning_pickup", stops: [{ stopName: "A", arrivalTime: "7:00 AM", sequence: 1 }] },
        { scheduleType: "morning_pickup", stops: [{ stopName: "B", arrivalTime: "7:30 AM", sequence: 1 }] },
      ],
    }),
  })
  expect(dupSchedule.status).toBe(400)

  const inactiveVehicleRes = await schoolFetch("/transport/vehicles", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      registrationNumber: "KA 11 XX 1111",
      vehicleType: "van",
      seatingCapacity: 12,
      status: "inactive",
    }),
  })
  expect(inactiveVehicleRes.status).toBe(201)
  const inactiveVehicle = (await inactiveVehicleRes.json()) as { vehicle: { id: string } }

  const inactiveAssign = await schoolFetch("/transport/routes", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      routeName: "Inactive assign",
      routeCode: "INACT",
      vehicleId: inactiveVehicle.vehicle.id,
      schedules: [{ scheduleType: "morning_pickup", stops: [{ stopName: "A", arrivalTime: "7:00 AM", sequence: 1 }] }],
    }),
  })
  expect(inactiveAssign.status).toBe(400)

  await schoolFetch(`/transport/routes/${routeBody.route.id}/archive`, schoolHost, { method: "POST", body: "{}" })
  await schoolFetch(`/transport/vehicles/${vehicleBody.vehicle.id}/archive`, schoolHost, { method: "POST", body: "{}" })
})

test("rejects overlapping vehicle assignments and enforces tenant isolation", async () => {
  const vehicleRes = await schoolFetch("/transport/vehicles", schoolHost, {
    method: "POST",
    body: JSON.stringify({ registrationNumber: "KA 55 MM 5555", vehicleType: "bus", seatingCapacity: 35 }),
  })
  const vehicle = ((await vehicleRes.json()) as { vehicle: { id: string } }).vehicle

  const routeOne = await schoolFetch("/transport/routes", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      routeName: "Route One",
      routeCode: "R-ONE",
      vehicleId: vehicle.id,
      schedules: [
        {
          scheduleType: "morning_pickup",
          stops: [
            { stopName: "A", arrivalTime: "7:00 AM", sequence: 1 },
            { stopName: "School", arrivalTime: "8:30 AM", sequence: 2 },
          ],
        },
      ],
    }),
  })
  expect(routeOne.status).toBe(201)

  const overlap = await schoolFetch("/transport/routes", schoolHost, {
    method: "POST",
    body: JSON.stringify({
      routeName: "Route Two",
      routeCode: "R-TWO",
      vehicleId: vehicle.id,
      schedules: [
        {
          scheduleType: "morning_pickup",
          stops: [
            { stopName: "B", arrivalTime: "7:30 AM", sequence: 1 },
            { stopName: "School", arrivalTime: "8:00 AM", sequence: 2 },
          ],
        },
      ],
    }),
  })
  expect(overlap.status).toBe(409)

  const listA = await schoolFetch("/transport/routes", schoolHost)
  const listB = await schoolFetch("/transport/routes", otherSchoolHost)
  const bodyA = (await listA.json()) as { routes: { routeCode: string }[] }
  const bodyB = (await listB.json()) as { routes: { routeCode: string }[] }
  expect(bodyA.routes.some((r) => r.routeCode === "R-ONE")).toBe(true)
  expect(bodyB.routes.some((r) => r.routeCode === "R-ONE")).toBe(false)

})

test("read-only admin cannot mutate transport", async () => {
  await createReadOnlyRole()
  const writeAttempt = await fetch(`${baseUrl}/v1/school/transport/vehicles`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: readOnlyCookies,
      "x-csrf-token": readOnlyCsrf!,
      origin: "http://localhost:3001",
      "x-mmk-school-host": schoolHost,
    },
    body: JSON.stringify({ registrationNumber: "KA 00 RO 0000", vehicleType: "bus", seatingCapacity: 10 }),
  })
  expect(writeAttempt.status).toBe(403)

  const readOk = await fetch(`${baseUrl}/v1/school/transport/vehicles`, {
    headers: {
      cookie: readOnlyCookies,
      origin: "http://localhost:3001",
      "x-mmk-school-host": schoolHost,
    },
  })
  expect(readOk.status).toBe(200)
})