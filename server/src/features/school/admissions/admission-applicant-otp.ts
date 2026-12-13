import { createHash, randomInt } from "node:crypto"

import { and, desc, eq, gt, isNull, sql } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { admissionApplicantAccounts, admissionApplicantSignupOtps } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { enqueueEmail } from "../../../queue/email-queue"
import { ApiError } from "../../platform/errors"
import { hashOtp, otpMatches } from "../auth/token"

const OTP_TTL_MS = () => env.OTP_TTL_SECONDS * 1000
const RESEND_COOLDOWN_MS = () => env.OTP_RESEND_COOLDOWN_SECONDS * 1000
const MAX_PER_HOUR = 8

function signupOtpScope(schoolId: string, email: string): string {
  return createHash("sha256").update(`${schoolId}:${email}`).digest("hex").slice(0, 32)
}

async function latestOpenOtp(schoolId: string, email: string) {
  const [row] = await getDb()
    .select()
    .from(admissionApplicantSignupOtps)
    .where(
      and(
        eq(admissionApplicantSignupOtps.schoolId, schoolId),
        eq(admissionApplicantSignupOtps.email, email),
        isNull(admissionApplicantSignupOtps.consumedAt),
      ),
    )
    .orderBy(desc(admissionApplicantSignupOtps.createdAt))
    .limit(1)
  return row ?? null
}

export async function sendApplicantSignupOtp(
  school: ResolvedSchool,
  rawEmail: string,
  correlationId: string | null,
): Promise<{ message: string }> {
  const email = rawEmail.trim().toLowerCase()
  const db = getDb()
  const [existing] = await db
    .select({ id: admissionApplicantAccounts.id })
    .from(admissionApplicantAccounts)
    .where(and(eq(admissionApplicantAccounts.schoolId, school.id), eq(admissionApplicantAccounts.email, email)))
    .limit(1)
  if (existing) {
    throw new ApiError(409, "CONFLICT", "An account with this email already exists. Sign in instead.")
  }

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000)
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(admissionApplicantSignupOtps)
    .where(
      and(
        eq(admissionApplicantSignupOtps.schoolId, school.id),
        eq(admissionApplicantSignupOtps.email, email),
        gt(admissionApplicantSignupOtps.createdAt, hourAgo),
      ),
    )
  if ((countRow?.total ?? 0) >= MAX_PER_HOUR) {
    throw new ApiError(429, "RATE_LIMITED", "Too many verification codes requested. Try again later.")
  }

  const latest = await latestOpenOtp(school.id, email)
  if (latest && Date.now() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS()) {
    throw new ApiError(429, "RATE_LIMITED", "Wait before requesting another code.")
  }

  const otp = randomInt(0, 1_000_000).toString().padStart(6, "0")
  const scope = signupOtpScope(school.id, email)
  await db
    .update(admissionApplicantSignupOtps)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(admissionApplicantSignupOtps.schoolId, school.id),
        eq(admissionApplicantSignupOtps.email, email),
        isNull(admissionApplicantSignupOtps.consumedAt),
      ),
    )

  await db.insert(admissionApplicantSignupOtps).values({
    schoolId: school.id,
    email,
    otpHash: hashOtp(otp, env.SCHOOL_ACCESS_TOKEN_SECRET, school.id, scope),
    expiresAt: new Date(Date.now() + OTP_TTL_MS()),
  })

  const minutes = Math.round(env.OTP_TTL_SECONDS / 60)
  await enqueueEmail({
    priority: "critical",
    jobType: "auth.admission_applicant_signup_otp",
    to: email,
    subject: `${school.name}: your verification code`,
    text: `Your verification code is ${otp}. It expires in ${minutes} minutes.`,
    html: `<p>Your verification code is <strong>${otp}</strong>.</p><p>It expires in ${minutes} minutes.</p>`,
    idempotencyKey: `admission-signup-otp:${school.id}:${email}:${Date.now()}`,
    schoolId: school.id,
    correlationId,
    devOnlyOtp: otp,
  }).catch(() => undefined)

  const exposeDevOtp = env.NODE_ENV !== "production" || env.EMAIL_PROVIDER === "console"
  return {
    message: "If the address is valid, a verification code has been sent.",
    ...(exposeDevOtp ? { devOnlyOtp: otp } : {}),
  }
}

export async function consumeApplicantSignupOtp(school: ResolvedSchool, emailInput: string, otp: string): Promise<void> {
  const email = emailInput.trim().toLowerCase()
  const row = await latestOpenOtp(school.id, email)
  if (!row || row.expiresAt < new Date()) {
    throw new ApiError(400, "OTP_INVALID", "The verification code is invalid or has expired.")
  }
  const scope = signupOtpScope(school.id, email)
  if (!otpMatches(otp, row.otpHash, env.SCHOOL_ACCESS_TOKEN_SECRET, school.id, scope)) {
    await getDb()
      .update(admissionApplicantSignupOtps)
      .set({ attempts: row.attempts + 1 })
      .where(eq(admissionApplicantSignupOtps.id, row.id))
  if (row.attempts + 1 >= env.OTP_MAX_ATTEMPTS) {
      await getDb()
        .update(admissionApplicantSignupOtps)
        .set({ consumedAt: new Date() })
        .where(eq(admissionApplicantSignupOtps.id, row.id))
    }
    throw new ApiError(400, "OTP_INVALID", "The verification code is invalid or has expired.")
  }
  await getDb()
    .update(admissionApplicantSignupOtps)
    .set({ consumedAt: new Date() })
    .where(eq(admissionApplicantSignupOtps.id, row.id))
}