import { ilike } from "drizzle-orm"

import { getDb } from "./index"
import { schools } from "./schema"
import { findUserByEmail } from "../features/platform/auth/auth.repository"
import { normalizeEmail } from "../features/platform/auth/auth.schemas"
import { hashPassword, verifyPassword } from "../features/platform/auth/password"
import { createSchool } from "../features/platform/schools/schools.service"
import {
  findAdminByEmail,
  insertPasswordHistory,
  updatePassword,
} from "../features/school/auth/auth.repository"

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ""
  return trimmed.length > 0 ? trimmed : null
}

function envFlag(value: string | undefined, defaultWhenUnset: boolean): boolean {
  if (value === undefined || value.trim() === "") {
    return defaultWhenUnset
  }
  return value === "true" || value === "1" || value.toLowerCase() === "yes"
}

function defaultSubscriptionRange(): { start: string; end: string } {
  const year = new Date().getFullYear()
  return {
    start: `${year}-04-01`,
    end: `${year + 1}-03-31`,
  }
}

/** Idempotent dev school: create once, then only refresh the school admin password from env. */
export async function seedDevSchoolFromEnv(
  source: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const nodeEnv = source.NODE_ENV ?? "development"
  const enabled = envFlag(
    source.DEV_SCHOOL_SEED_ENABLED,
    nodeEnv !== "production",
  )
  if (!enabled) {
    return
  }

  if (nodeEnv === "production" && source.DEV_SCHOOL_SEED_CONFIRM !== "yes") {
    throw new Error(
      "Refusing to seed a dev school in production without DEV_SCHOOL_SEED_CONFIRM=yes.",
    )
  }

  const platformEmail = source.PLATFORM_ADMIN_SEED_EMAIL?.trim() ?? ""
  const schoolCode = (source.DEV_SCHOOL_CODE?.trim() || "VPHS").toUpperCase()
  const adminPassword = source.DEV_SCHOOL_ADMIN_PASSWORD ?? ""
  const adminEmail = normalizeEmail(
    source.DEV_SCHOOL_ADMIN_EMAIL?.trim() || `admin@${schoolCode.toLowerCase().replace(/-/g, "")}.local`,
  )

  if (!platformEmail) {
    throw new Error("PLATFORM_ADMIN_SEED_EMAIL is required before seeding a dev school.")
  }
  if (!adminPassword) {
    console.log("Dev school seed skipped (DEV_SCHOOL_ADMIN_PASSWORD not set).")
    return
  }

  try {
    const { assertPasswordPolicy } = await import("../features/platform/auth/password")
    assertPasswordPolicy(adminPassword)
  } catch {
    throw new Error(
      "DEV_SCHOOL_ADMIN_PASSWORD must be 8 to 128 characters and include a letter and a number.",
    )
  }

  const db = getDb()
  const actor = await findUserByEmail(db, normalizeEmail(platformEmail))
  if (!actor) {
    throw new Error("Run platform admin seed first (PLATFORM_ADMIN_SEED_*).")
  }

  const [existingSchool] = await db
    .select()
    .from(schools)
    .where(ilike(schools.schoolCode, schoolCode))
    .limit(1)

  if (existingSchool) {
    const admin = await findAdminByEmail(db, existingSchool.id, adminEmail)
    if (!admin) {
      console.log(
        `Dev school ${schoolCode} already exists; no school admin at ${adminEmail} to update.`,
      )
      return
    }
    if (admin.status !== "active") {
      throw new Error("The dev school admin account is not active.")
    }
    const matches = admin.passwordHash
      ? await verifyPassword(adminPassword, admin.passwordHash)
      : false
    if (!matches) {
      const passwordHash = await hashPassword(adminPassword)
      if (admin.passwordHash) {
        await insertPasswordHistory(db, admin.id, admin.passwordHash)
      }
      await updatePassword(db, admin.id, passwordHash, true)
      console.log(`Dev school ${schoolCode} admin password updated.`)
    } else {
      console.log(`Dev school ${schoolCode} already present.`)
    }
    return
  }

  const { start, end } = defaultSubscriptionRange()
  const name = source.DEV_SCHOOL_NAME?.trim() || "MMK Demo School"
  const adminName = source.DEV_SCHOOL_ADMIN_NAME?.trim() || "School Administrator"

  await createSchool(
    actor.id,
    {
      name,
      schoolCode,
      website: blankToNull(source.DEV_SCHOOL_WEBSITE) ?? "",
      email: normalizeEmail(source.DEV_SCHOOL_EMAIL?.trim() || adminEmail),
      phone: source.DEV_SCHOOL_PHONE?.trim() || "9000000000",
      schoolType: "k12",
      board: source.DEV_SCHOOL_BOARD?.trim() || "",
      country: source.DEV_SCHOOL_COUNTRY?.trim() || "India",
      state: source.DEV_SCHOOL_STATE?.trim() || "Tamil Nadu",
      city: source.DEV_SCHOOL_CITY?.trim() || "Chennai",
      postalCode: source.DEV_SCHOOL_POSTAL_CODE?.trim() || "600001",
      addressLine1: source.DEV_SCHOOL_ADDRESS?.trim() || "1 School Road",
      addressLine2: "",
      billingModel: "per_student",
      perStudentRate: source.DEV_SCHOOL_PER_STUDENT_RATE?.trim() || "10.00",
      billingFrequency: "monthly",
      subscriptionStart: source.DEV_SCHOOL_SUBSCRIPTION_START?.trim() || start,
      subscriptionEnd: source.DEV_SCHOOL_SUBSCRIPTION_END?.trim() || end,
      commercialNotes: "",
      description: source.DEV_SCHOOL_DESCRIPTION?.trim() || "Seeded development school.",
      adminName,
      adminEmail,
      adminPhone: source.DEV_SCHOOL_ADMIN_PHONE?.trim() || "9000000001",
      adminPassword,
      adminPasswordConfirm: adminPassword,
    },
    {
      ipAddress: null,
      userAgent: "db-seed",
      correlationId: "dev-school-seed",
    },
    { idempotencyKey: `dev-school-seed:${schoolCode}` },
  )
  console.log(`Dev school ${schoolCode} created.`)
}