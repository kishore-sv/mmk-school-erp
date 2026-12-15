import { randomInt } from "node:crypto"

import { and, desc, eq, gt, isNull, sql } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { schoolAdminActionOtps } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { enqueueEmail } from "../../../queue/email-queue"
import { ApiError } from "../../platform/errors"
import * as authRepo from "../auth/auth.repository"
import { hashOtp, otpMatches } from "../auth/token"

const ACTION_ADMIN_CREATE = "admin.create"
const RESEND_COOLDOWN_MS = () => env.OTP_RESEND_COOLDOWN_SECONDS * 1000
const OTP_TTL_MS = () => env.OTP_TTL_SECONDS * 1000
const MAX_PER_HOUR = 5

type RequestMeta = {
  ipAddress: string
  userAgent: string | null
  correlationId: string | null
}

async function latestOpenOtp(actorAdminId: string, action: string) {
  const db = getDb()
  const [row] = await db
    .select()
    .from(schoolAdminActionOtps)
    .where(
      and(
        eq(schoolAdminActionOtps.actorAdminId, actorAdminId),
        eq(schoolAdminActionOtps.action, action),
        isNull(schoolAdminActionOtps.consumedAt),
      ),
    )
    .orderBy(desc(schoolAdminActionOtps.createdAt))
    .limit(1)
  return row ?? null
}

async function invalidateOpen(actorAdminId: string, action: string) {
  const db = getDb()
  await db
    .update(schoolAdminActionOtps)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(schoolAdminActionOtps.actorAdminId, actorAdminId),
        eq(schoolAdminActionOtps.action, action),
        isNull(schoolAdminActionOtps.consumedAt),
      ),
    )
}

export async function sendAdminCreationOtp(
  school: ResolvedSchool,
  actorAdminId: string,
  meta: RequestMeta,
): Promise<{ message: string }> {
  const db = getDb()
  const actor = await authRepo.findAdminById(db, actorAdminId)
  if (!actor || actor.schoolId !== school.id || actor.status !== "active") {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  if (!actor.isSuperAdmin) {
    throw new ApiError(403, "FORBIDDEN", "Only the super administrator can add administrators with email verification.")
  }

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000)
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(schoolAdminActionOtps)
    .where(
      and(
        eq(schoolAdminActionOtps.actorAdminId, actorAdminId),
        eq(schoolAdminActionOtps.action, ACTION_ADMIN_CREATE),
        gt(schoolAdminActionOtps.createdAt, hourAgo),
      ),
    )
  if ((countRow?.total ?? 0) >= MAX_PER_HOUR) {
    throw new ApiError(429, "RATE_LIMITED", "Too many verification codes requested. Try again later.")
  }

  const latest = await latestOpenOtp(actorAdminId, ACTION_ADMIN_CREATE)
  if (latest && Date.now() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS()) {
    throw new ApiError(429, "RATE_LIMITED", "Wait before requesting another code.")
  }

  const otp = randomInt(0, 1_000_000).toString().padStart(6, "0")
  await invalidateOpen(actorAdminId, ACTION_ADMIN_CREATE)
  await db.insert(schoolAdminActionOtps).values({
    schoolId: school.id,
    actorAdminId,
    action: ACTION_ADMIN_CREATE,
    otpHash: hashOtp(otp, env.SCHOOL_ACCESS_TOKEN_SECRET, school.id, actorAdminId),
    expiresAt: new Date(Date.now() + OTP_TTL_MS()),
  })

  const minutes = Math.round(env.OTP_TTL_SECONDS / 60)
  const text = [
    `Use this code to confirm creating a new School Admin for ${school.name}.`,
    ``,
    `Code: ${otp}`,
    `It expires in ${minutes} minutes.`,
    `If you did not request this, sign out and contact your platform administrator.`,
  ].join("\n")

  await enqueueEmail({
    priority: "critical",
    jobType: "auth.admin_create_otp",
    to: actor.email,
    subject: `${school.name} administrator creation code`,
    text,
    html: `<p>Use this code to confirm creating a new School Admin for ${school.name}.</p><p><strong>${otp}</strong></p><p>It expires in ${minutes} minutes.</p>`,
    idempotencyKey: `admin-create-otp:${actorAdminId}:${Date.now()}`,
    schoolId: school.id,
    correlationId: meta.correlationId,
    devOnlyOtp: otp,
  }).catch(() => undefined)

  if (env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console
    console.log(`[school-admin] Admin creation OTP for ${actor.email}: ${otp}`)
  }

  return {
    message:
      env.NODE_ENV === "development" && env.EMAIL_PROVIDER === "console"
        ? `A verification code was prepared for ${actor.email}. Check the worker log for the console email preview.`
        : `If the address is valid, a verification code has been sent to ${actor.email}.`,
  }
}

export async function verifyAdminCreationOtp(
  school: ResolvedSchool,
  actorAdminId: string,
  otp: string,
): Promise<void> {
  const row = await latestOpenOtp(actorAdminId, ACTION_ADMIN_CREATE)
  if (!row || row.schoolId !== school.id) {
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  if (row.expiresAt.getTime() <= Date.now()) {
    await getDb()
      .update(schoolAdminActionOtps)
      .set({ consumedAt: new Date() })
      .where(eq(schoolAdminActionOtps.id, row.id))
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  if (row.attempts >= env.OTP_MAX_ATTEMPTS) {
    await getDb()
      .update(schoolAdminActionOtps)
      .set({ consumedAt: new Date() })
      .where(eq(schoolAdminActionOtps.id, row.id))
    throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Request a new code.")
  }
  if (!otpMatches(otp, row.otpHash, env.SCHOOL_ACCESS_TOKEN_SECRET, school.id, actorAdminId)) {
    await getDb()
      .update(schoolAdminActionOtps)
      .set({ attempts: sql`${schoolAdminActionOtps.attempts} + 1` })
      .where(eq(schoolAdminActionOtps.id, row.id))
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  await getDb()
    .update(schoolAdminActionOtps)
    .set({ consumedAt: new Date() })
    .where(eq(schoolAdminActionOtps.id, row.id))
}