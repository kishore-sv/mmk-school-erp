import { randomInt, randomUUID } from "node:crypto"

import { env } from "../../../config"
import { enqueueEmail } from "../../../queue/email-queue"
import { getDb } from "../../../db"
import { insertAudit } from "../audit/audit.repository"
import { ApiError } from "../errors"
import * as repo from "./auth.repository"
import { normalizeEmail } from "./auth.schemas"
import {
  assertPasswordPolicy,
  hashPassword,
  verifyPassword,
} from "./password"
import {
  extendIdleDeadline,
  sessionDeadlines,
  sessionIsValid,
} from "../../../auth/session-policy"
import {
  createCsrfToken,
  createRefreshToken,
  hashRefreshToken,
  createResetToken,
  hashOtp,
  hashResetToken,
  otpMatches,
  signAccessToken,
} from "./token"

const GENERIC_LOGIN_ERROR = "The email or password is incorrect."
const GENERIC_RESET = "If an account exists for that email, a verification code has been sent."
const RESET_HOUR_LIMIT = 5

function readEnvNumber(name: string, fallback: number): number {
  const parsed = Number(process.env[name])
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function loginRateLimitActive(): boolean {
  const nodeEnv = process.env.NODE_ENV ?? env.NODE_ENV
  if (nodeEnv === "test") {
    return true
  }
  if (nodeEnv === "development") {
    return (process.env.PLATFORM_LOGIN_RATE_LIMIT_ENABLED ?? String(env.PLATFORM_LOGIN_RATE_LIMIT_ENABLED)) === "true"
  }
  return true
}

function loginAttemptWindowMs(): number {
  return readEnvNumber(
    "PLATFORM_LOGIN_ATTEMPT_WINDOW_SECONDS",
    env.PLATFORM_LOGIN_ATTEMPT_WINDOW_SECONDS,
  ) * 1000
}

function loginAttemptLimit(): number {
  return readEnvNumber("PLATFORM_LOGIN_ATTEMPT_LIMIT", env.PLATFORM_LOGIN_ATTEMPT_LIMIT)
}

export type PublicAdmin = {
  id: string
  email: string
  name: string
  status: "active" | "disabled"
  mustChangePassword: boolean
}

export type IssuedSession = {
  user: PublicAdmin
  accessToken: string
  refreshToken: string
  csrfToken: string
  absoluteExpiresAt: Date
}

type RequestMeta = {
  ipAddress: string
  userAgent: string | null
  correlationId: string | null
}

function publicUser(user: repo.AdminUser): PublicAdmin {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
  }
}

async function issueSession(
  user: repo.AdminUser,
  meta: RequestMeta,
  familyId: string = randomUUID(),
): Promise<IssuedSession> {
  const refreshToken = createRefreshToken()
  const deadlines = sessionDeadlines("platform_admin")
  const session = await repo.insertSession(getDb(), {
    adminUserId: user.id,
    refreshTokenHash: hashRefreshToken(refreshToken, env.PLATFORM_ACCESS_TOKEN_SECRET),
    tokenFamilyId: familyId as repo.AdminSession["tokenFamilyId"],
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt: deadlines.idleExpiresAt,
    absoluteExpiresAt: deadlines.absoluteExpiresAt,
  })
  const issued = {
    user: publicUser(user),
    refreshToken,
    csrfToken: createCsrfToken(),
    accessToken: signAccessToken(
      {
        sub: user.id,
        sid: session.id,
        fam: familyId,
        mcp: user.mustChangePassword,
      },
      env.PLATFORM_ACCESS_TOKEN_SECRET,
    ),
    absoluteExpiresAt: deadlines.absoluteExpiresAt,
  }
  return issued
}

export async function login(
  input: { email: string; password: string },
  meta: RequestMeta,
): Promise<IssuedSession> {
  const email = normalizeEmail(input.email)
  const db = getDb()
  if (loginRateLimitActive()) {
    const since = new Date(Date.now() - loginAttemptWindowMs())
    const attempts = await repo.countRecentAttempts(db, email, meta.ipAddress, since)
    if (attempts >= loginAttemptLimit()) {
      throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Try again later.")
    }
  }

  const user = await repo.findUserByEmail(db, email)
  const passwordMatches = user
    ? await verifyPassword(input.password, user.passwordHash)
    : await verifyPassword(input.password, await dummyHash())

  if (!user || !passwordMatches || user.status !== "active" || user.archivedAt) {
    await repo.recordAttempt(db, email, meta.ipAddress)
    throw new ApiError(401, "INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR)
  }

  await repo.clearAttempts(db, email, meta.ipAddress)
  await repo.markLogin(db, user.id)
  const issued = await issueSession(user, meta)
  await insertAudit(db, {
    actorAdminId: user.id,
    action: "platform_admin.login",
    entityType: "platform_admin_user",
    entityId: user.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return issued
}

let cachedDummyHash: Promise<string> | null = null

function dummyHash(): Promise<string> {
  cachedDummyHash ??= hashPassword("timing-equalizer-not-a-credential")
  return cachedDummyHash
}

export async function refresh(
  refreshToken: string,
  meta: RequestMeta,
): Promise<IssuedSession> {
  const db = getDb()
  const hash = hashRefreshToken(refreshToken, env.PLATFORM_ACCESS_TOKEN_SECRET)
  const session = await repo.findSessionByHash(db, hash)
  if (!session) {
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  if (session.revokedAt) {
    await repo.revokeFamily(db, session.tokenFamilyId)
    await insertAudit(db, {
      actorAdminId: session.adminUserId,
      action: "platform_admin.session_reuse_detected",
      entityType: "platform_admin_session",
      entityId: session.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  if (!sessionIsValid(session)) {
    await repo.revokeSession(db, session.id)
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  const user = await repo.findUserById(db, session.adminUserId)
  if (!user || user.status !== "active" || user.archivedAt) {
    await repo.revokeFamily(db, session.tokenFamilyId)
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  const absoluteExpiresAt = session.absoluteExpiresAt
  const idleExpiresAt = extendIdleDeadline("platform_admin")
  await repo.revokeSession(db, session.id)
  const nextRefresh = createRefreshToken()
  const familyId = session.tokenFamilyId
  const created = await repo.insertSession(db, {
    adminUserId: user.id,
    refreshTokenHash: hashRefreshToken(nextRefresh, env.PLATFORM_ACCESS_TOKEN_SECRET),
    tokenFamilyId: familyId,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt: idleExpiresAt,
    absoluteExpiresAt,
  })
  const issued = {
    user: publicUser(user),
    refreshToken: nextRefresh,
    csrfToken: createCsrfToken(),
    accessToken: signAccessToken(
      {
        sub: user.id,
        sid: created.id,
        fam: familyId,
        mcp: user.mustChangePassword,
      },
      env.PLATFORM_ACCESS_TOKEN_SECRET,
    ),
    absoluteExpiresAt,
  }
  return issued
}

export async function logout(
  input: { refreshToken?: string; sessionId?: string },
  meta: RequestMeta,
): Promise<void> {
  const db = getDb()
  let session: repo.AdminSession | null = null
  if (input.refreshToken) {
    session = await repo.findSessionByHash(
      db,
      hashRefreshToken(input.refreshToken, env.PLATFORM_ACCESS_TOKEN_SECRET),
    )
  } else if (input.sessionId) {
    session = await repo.findSessionById(db, input.sessionId)
  }
  if (session && !session.revokedAt) {
    await repo.revokeSession(db, session.id)
    await insertAudit(db, {
      actorAdminId: session.adminUserId,
      action: "platform_admin.logout",
      entityType: "platform_admin_session",
      entityId: session.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  }
}

export async function currentUser(userId: string): Promise<PublicAdmin> {
  const user = await repo.findUserById(getDb(), userId)
  if (!user || user.status !== "active" || user.archivedAt) {
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  return publicUser(user)
}

export async function changePassword(
  userId: string,
  input: { currentPassword: string; newPassword: string; confirmPassword?: string },
  meta: RequestMeta,
): Promise<IssuedSession> {
  if (input.confirmPassword !== undefined && input.newPassword !== input.confirmPassword) {
    throw new ApiError(400, "VALIDATION_ERROR", "The passwords do not match.")
  }
  try {
    assertPasswordPolicy(input.newPassword)
  } catch {
    throw new ApiError(
      400,
      "PASSWORD_POLICY",
      "Use at least 8 characters with a letter and a number.",
    )
  }
  const db = getDb()
  const user = await repo.findUserById(db, userId)
  if (!user || user.status !== "active") {
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  if (user.mustChangePassword) {
    const history = await repo.recentPasswordHashes(db, user.id)
    for (const previous of [user.passwordHash, ...history]) {
      if (await verifyPassword(input.newPassword, previous)) {
        throw new ApiError(
          400,
          "PASSWORD_REUSE",
          "Choose a password that has not been used before.",
        )
      }
    }
    const nextHash = await hashPassword(input.newPassword)
    await repo.insertPasswordHistory(db, user.id, user.passwordHash)
    await repo.updatePassword(db, user.id, nextHash)
    await repo.revokeAllForUser(db, user.id)
    const updated = await repo.findUserById(db, user.id)
    if (!updated) {
      throw new ApiError(500, "INTERNAL_ERROR", "The request could not be completed.")
    }
    await insertAudit(db, {
      actorAdminId: user.id,
      action: "platform_admin.password_changed",
      entityType: "platform_admin_user",
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return issueSession(updated, meta)
  }
  if (!input.currentPassword) {
    throw new ApiError(400, "VALIDATION_ERROR", "Enter the current password.")
  }
  const currentMatches = await verifyPassword(
    input.currentPassword,
    user.passwordHash,
  )
  if (!currentMatches) {
    throw new ApiError(400, "INVALID_CREDENTIALS", "The current password is incorrect.")
  }
  if (input.currentPassword === input.newPassword) {
    throw new ApiError(
      400,
      "PASSWORD_REUSE",
      "Choose a password that has not been used before.",
    )
  }
  const history = await repo.recentPasswordHashes(db, user.id)
  for (const previous of [user.passwordHash, ...history]) {
    if (await verifyPassword(input.newPassword, previous)) {
      throw new ApiError(
        400,
        "PASSWORD_REUSE",
        "Choose a password that has not been used before.",
      )
    }
  }
  const nextHash = await hashPassword(input.newPassword)
  await repo.insertPasswordHistory(db, user.id, user.passwordHash)
  await repo.updatePassword(db, user.id, nextHash)
  await repo.revokeAllForUser(db, user.id)
  const updated = await repo.findUserById(db, user.id)
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "The request could not be completed.")
  }
  await insertAudit(db, {
    actorAdminId: user.id,
    action: "platform_admin.password_changed",
    entityType: "platform_admin_user",
    entityId: user.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return issueSession(updated, meta)
}

async function applyNewPassword(
  user: repo.AdminUser,
  newPassword: string,
  meta: RequestMeta,
  action: string,
): Promise<IssuedSession> {
  try {
    assertPasswordPolicy(newPassword)
  } catch {
    throw new ApiError(
      400,
      "PASSWORD_POLICY",
      "Use at least 8 characters with a letter and a number.",
    )
  }
  const db = getDb()
  const history = await repo.recentPasswordHashes(db, user.id)
  for (const previous of [user.passwordHash, ...history]) {
    if (await verifyPassword(newPassword, previous)) {
      throw new ApiError(
        400,
        "PASSWORD_REUSE",
        "Choose a password that has not been used before.",
      )
    }
  }
  const nextHash = await hashPassword(newPassword)
  await repo.insertPasswordHistory(db, user.id, user.passwordHash)
  await repo.updatePassword(db, user.id, nextHash)
  await repo.revokeAllForUser(db, user.id)
  const updated = await repo.findUserById(db, user.id)
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "The request could not be completed.")
  }
  await insertAudit(db, {
    actorAdminId: user.id,
    action,
    entityType: "platform_admin_user",
    entityId: user.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return issueSession(updated, meta)
}

export async function forgotPassword(email: string, meta: RequestMeta): Promise<void> {
  const db = getDb()
  const normalized = normalizeEmail(email)
  const user = await repo.findUserByEmail(db, normalized)
  if (!user || user.status !== "active" || user.archivedAt) {
    return
  }
  const recent = await repo.countPasswordResetsSince(
    db,
    user.id,
    new Date(Date.now() - 60 * 60 * 1000),
  )
  if (recent >= RESET_HOUR_LIMIT) {
    return
  }
  const latest = await repo.latestPasswordReset(db, user.id)
  if (latest && Date.now() - latest.createdAt.getTime() < env.OTP_RESEND_COOLDOWN_SECONDS * 1000) {
    return
  }
  const otp = randomInt(0, 1_000_000).toString().padStart(6, "0")
  await repo.invalidateOpenPasswordResets(db, user.id)
  await repo.insertPasswordReset(db, {
    adminUserId: user.id,
    otpHash: hashOtp(otp, env.PLATFORM_ACCESS_TOKEN_SECRET, user.id),
    expiresAt: new Date(Date.now() + env.OTP_TTL_SECONDS * 1000),
  })
  const minutes = Math.round(env.OTP_TTL_SECONDS / 60)
  await enqueueEmail({
    priority: "critical",
    jobType: "auth.password_reset_otp",
    to: user.email,
    subject: "MMK Platform Admin password reset code",
    text: [
      "Use this code to reset the Platform Admin password.",
      "",
      `Code: ${otp}`,
      `It expires in ${minutes} minutes.`,
      "If you did not request this, you can ignore this email.",
    ].join("\n"),
    html: `<p>Use this code to reset the Platform Admin password.</p><p><strong>${otp}</strong></p><p>It expires in ${minutes} minutes.</p>`,
    idempotencyKey: `platform-otp:${user.id}:${Date.now()}`,
    correlationId: meta.correlationId,
    devOnlyOtp: otp,
  })
}

export async function verifyResetOtp(email: string, otp: string): Promise<string> {
  const db = getDb()
  const user = await repo.findUserByEmail(db, normalizeEmail(email))
  if (!user || user.status !== "active" || user.archivedAt) {
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  const reset = await repo.latestPasswordReset(db, user.id)
  if (!reset || reset.consumedAt || reset.verifiedAt) {
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  if (reset.expiresAt.getTime() <= Date.now()) {
    await repo.consumePasswordReset(db, reset.id)
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  if (reset.attempts >= env.OTP_MAX_ATTEMPTS) {
    await repo.consumePasswordReset(db, reset.id)
    throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Request a new code.")
  }
  if (!otpMatches(otp, reset.otpHash, env.PLATFORM_ACCESS_TOKEN_SECRET, user.id)) {
    await repo.incrementPasswordResetAttempts(db, reset.id)
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  const token = createResetToken()
  await repo.markPasswordResetVerified(
    db,
    reset.id,
    hashResetToken(token, env.PLATFORM_ACCESS_TOKEN_SECRET),
    new Date(Date.now() + 10 * 60 * 1000),
  )
  return token
}

export async function resetPassword(
  resetToken: string,
  newPassword: string,
  confirmPassword: string,
  meta: RequestMeta,
): Promise<IssuedSession> {
  if (newPassword !== confirmPassword) {
    throw new ApiError(400, "VALIDATION_ERROR", "The passwords do not match.")
  }
  const db = getDb()
  const reset = await repo.findPasswordResetByTokenHash(
    db,
    hashResetToken(resetToken, env.PLATFORM_ACCESS_TOKEN_SECRET),
  )
  if (
    !reset ||
    reset.consumedAt ||
    !reset.verifiedAt ||
    !reset.resetTokenExpiresAt ||
    reset.resetTokenExpiresAt.getTime() <= Date.now()
  ) {
    throw new ApiError(400, "INVALID_RESET", "The password reset session is no longer valid.")
  }
  const user = await repo.findUserById(db, reset.adminUserId)
  if (!user || user.status !== "active" || user.archivedAt) {
    throw new ApiError(400, "INVALID_RESET", "The password reset session is no longer valid.")
  }
  const issued = await applyNewPassword(user, newPassword, meta, "platform_admin.password_reset")
  await repo.consumePasswordReset(db, reset.id)
  return issued
}

export function neutralResetMessage(): string {
  return GENERIC_RESET
}

export async function requireActiveSession(sessionId: string, userId: string) {
  const session = await repo.findSessionById(getDb(), sessionId)
  if (
    !session ||
    session.adminUserId !== userId ||
    !sessionIsValid(session)
  ) {
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  return currentUser(userId)
}
