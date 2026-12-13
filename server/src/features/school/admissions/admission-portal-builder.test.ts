import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server } from "node:http"
import { eq } from "drizzle-orm"

import { createApp } from "../../../app"
import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { schoolAdminAccounts } from "../../../db/schema"
import { createSchool } from "../../platform/schools/schools.service"
import { findUserByEmail } from "../../platform/auth/auth.repository"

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

function cookiesFrom(response: Response): string {
  const list = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : []
  return list.map((cookie) => cookie.split(";")[0]).join("; ")
}

function csrfFrom(cookies: string): string | null {
  const match = cookies.split("; ").find((part) => part.startsWith("mmk_school_csrf="))
  return match ? decodeURIComponent(match.split("=")[1] ?? "") : null
}

test("admission portal builder draft publish flow updates public website only after publish", async () => {
  const schoolCode = `APB${Date.now().toString(36).toUpperCase()}`
  const adminEmail = `admin-${schoolCode.toLowerCase()}@example.edu`
  const adminHost = `${schoolCode.toLowerCase()}.localhost:3001`
  const admissionsHost = `${schoolCode.toLowerCase()}.localhost:3003`

  const actor = await findUserByEmail(getDb(), platformEmail)
  expect(actor).not.toBeNull()
  await createSchool(
    actor!.id,
    {
      name: "Portal Builder School",
      schoolCode,
      website: "",
      email: `office+${schoolCode.toLowerCase()}@example.edu`,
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
      adminName: "Builder Admin",
      adminEmail,
      adminPhone: "9840011102",
      adminPassword: "Super-secure-12",
      adminPasswordConfirm: "Super-secure-12",
    },
    { ipAddress: "127.0.0.1", userAgent: "test", correlationId: "portal-builder-test" },
  )

  await getDb().update(schoolAdminAccounts).set({ mustChangePassword: false }).where(eq(schoolAdminAccounts.email, adminEmail))

  const login = await fetch(`${baseUrl}/v1/school/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mmk-school-host": adminHost, origin: "http://localhost:3001" },
    body: JSON.stringify({ email: adminEmail, password: "Super-secure-12" }),
  })
  expect(login.status).toBe(200)
  const cookies = cookiesFrom(login)
  const csrf = csrfFrom(cookies)
  expect(csrf).toBeTruthy()

  const stateResponse = await fetch(`${baseUrl}/v1/school/admission-portal-builder`, {
    headers: { cookie: cookies, "x-mmk-school-host": adminHost, origin: "http://localhost:3001" },
  })
  expect(stateResponse.status).toBe(200)
  const state = (await stateResponse.json()) as {
    draft: { website: { sections: Array<{ type: string; headline?: string }> } }
    publication: { hasPublished: boolean }
  }
  expect(state.publication.hasPublished).toBe(false)
  const hero = state.draft.website.sections.find((s) => s.type === "hero")
  expect(hero?.headline).toBeTruthy()

  const publishResponse = await fetch(`${baseUrl}/v1/school/admission-portal-builder/publish`, {
    method: "POST",
    headers: {
      cookie: cookies,
      "x-csrf-token": csrf!,
      "x-mmk-school-host": adminHost,
      origin: "http://localhost:3001",
    },
  })
  expect(publishResponse.status).toBe(200)

  const publicAfterFirstPublish = await fetch(`${baseUrl}/v1/school/admissions/public/website`, {
    headers: { "x-mmk-school-host": admissionsHost },
  })
  expect(publicAfterFirstPublish.status).toBe(200)
  const publishedV1 = (await publicAfterFirstPublish.json()) as {
    website: { sections: Array<{ type: string; headline?: string }> }
  }
  const publishedHeroV1 = publishedV1.website.sections.find((s) => s.type === "hero")
  expect(publishedHeroV1?.headline).toBe(hero?.headline)

  const draftHeadline = "Published headline from builder test"
  const draftWebsite = {
    ...state.draft.website,
    sections: state.draft.website.sections.map((section) =>
      section.type === "hero" ? { ...section, headline: draftHeadline } : section,
    ),
  }

  const patchResponse = await fetch(`${baseUrl}/v1/school/admission-portal-builder/draft`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      cookie: cookies,
      "x-csrf-token": csrf!,
      "x-mmk-school-host": adminHost,
      origin: "http://localhost:3001",
    },
    body: JSON.stringify({ website: draftWebsite }),
  })
  expect(patchResponse.status).toBe(200)

  const publicWhileDraft = await fetch(`${baseUrl}/v1/school/admissions/public/website`, {
    headers: { "x-mmk-school-host": admissionsHost },
  })
  const publishedWhileDraft = (await publicWhileDraft.json()) as {
    website: { sections: Array<{ type: string; headline?: string }> }
  }
  const heroWhileDraft = publishedWhileDraft.website.sections.find((s) => s.type === "hero")
  expect(heroWhileDraft?.headline).toBe(hero?.headline)

  const publishAgain = await fetch(`${baseUrl}/v1/school/admission-portal-builder/publish`, {
    method: "POST",
    headers: {
      cookie: cookies,
      "x-csrf-token": csrf!,
      "x-mmk-school-host": adminHost,
      origin: "http://localhost:3001",
    },
  })
  expect(publishAgain.status).toBe(200)

  const publicV2 = await fetch(`${baseUrl}/v1/school/admissions/public/website`, {
    headers: { "x-mmk-school-host": admissionsHost },
  })
  const publishedV2 = (await publicV2.json()) as {
    website: { sections: Array<{ type: string; headline?: string }> }
  }
  const publishedHeroV2 = publishedV2.website.sections.find((s) => s.type === "hero")
  expect(publishedHeroV2?.headline).toBe(draftHeadline)
})