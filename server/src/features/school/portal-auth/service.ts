import { randomInt, randomUUID } from "node:crypto"

import { eq } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { staffProfiles, students } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { enqueueEmail } from "../../../queue/email-queue"
import { assetUrl } from "../../../storage/asset-url"
import {
  extendIdleDeadline,
  refreshGraceSeconds,
  reuseDetectionEnabled,
  sessionDeadlines,
  sessionIsValid,
} from "../../../auth/session-policy"
import { ApiError } from "../../platform/errors"
import { assertPasswordPolicy, hashPassword, verifyPassword } from "../../platform/auth/password"
import { normalizeTeacherLoginUsername } from "../teachers/teacher-credentials"
import * as lookup from "./account-lookup"
import * as repo from "./repository"
import * as parentChildren from "./parent-children"
import {
  createCsrfToken,
  createRefreshToken,
  createResetToken,
  hashPortalRefreshToken,
  hashPortalResetToken,
  hashPortalTeacherOtp,
  portalTeacherOtpMatches,
  signPortalAccessToken,
  type PortalRole,
} from "./token"

const GENERIC_LOGIN = "The username or password is incorrect."
const GENERIC_RESET = "If an account exists for that email, a verification code has been sent."
const ATTEMPT_LIMIT = 5
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000
const RESET_HOUR_LIMIT = 5

export type PublicPortalUser = {
  role: PortalRole
  accountId: string
  entityId: string
  loginUsername: string
  displayName: string
  subtitle: string
  mustChangePassword: boolean
  schoolId: string
  schoolCode: string
  schoolName: string
  schoolLogoUrl: string | null
  profilePhotoUrl: string | null
  selectedStudent?: parentChildren.LinkedChild | null
  linkedChildren?: parentChildren.LinkedChild[]
}

export type IssuedPortalSession = {
  user: PublicPortalUser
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

let cachedDummyHash: Promise<string> | null = null
function dummyHash(): Promise<string> {
  cachedDummyHash ??= hashPassword("timing-equalizer-not-a-credential")
  return cachedDummyHash
}

function assertSchoolOpen(school: ResolvedSchool): void {
  if (school.status !== "active" || school.tenantStatus !== "active") {
    throw new ApiError(403, "SCHOOL_UNAVAILABLE", "This school account is not available.")
  }
}

async function studentProfilePhoto(studentId: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ photoObjectKey: students.photoObjectKey })
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1)
  return assetUrl(row?.photoObjectKey ?? null)
}

async function sidebarProfilePhotoUrl(
  schoolId: string,
  account: lookup.ResolvedPortalAccount,
  session?: { selectedStudentId: string | null },
  children?: parentChildren.LinkedChild[],
): Promise<string | null> {
  if (account.role === "teacher") {
    const [row] = await getDb()
      .select({ photoObjectKey: staffProfiles.photoObjectKey })
      .from(staffProfiles)
      .where(eq(staffProfiles.id, account.entityId))
      .limit(1)
    return assetUrl(row?.photoObjectKey ?? null)
  }
  if (account.role === "driver") {
    const { transportDrivers } = await import("../../../db/schema")
    const [row] = await getDb()
      .select({ photoObjectKey: transportDrivers.photoObjectKey })
      .from(transportDrivers)
      .where(eq(transportDrivers.id, account.entityId))
      .limit(1)
    return assetUrl(row?.photoObjectKey ?? null)
  }
  if (account.role === "student") {
    return studentProfilePhoto(account.entityId)
  }
  const linked = children ?? (await parentChildren.listLinkedChildren(getDb(), schoolId, account.entityId))
  const selectedId = session?.selectedStudentId ?? parentChildren.pickDefaultChild(linked)
  if (!selectedId) {
    return null
  }
  const fromList = linked.find((child) => child.studentId === selectedId)?.photoUrl
  if (fromList) {
    return fromList
  }
  return studentProfilePhoto(selectedId)
}

async function publicUser(
  school: ResolvedSchool,
  account: lookup.ResolvedPortalAccount,
  session?: { selectedStudentId: string | null },
): Promise<PublicPortalUser> {
  const children =
    account.role === "parent"
      ? await parentChildren.listLinkedChildren(getDb(), school.id, account.entityId)
      : undefined
  const effectiveStudentId =
    account.role === "parent"
      ? (session?.selectedStudentId ?? parentChildren.pickDefaultChild(children!))
      : null
  const selected =
    account.role === "parent" && effectiveStudentId
      ? (children!.find((child) => child.studentId === effectiveStudentId) ?? null)
      : null

  const base: PublicPortalUser = {
    role: account.role,
    accountId: account.accountId,
    entityId: account.entityId,
    loginUsername: account.loginUsername,
    displayName: account.displayName,
    subtitle: account.subtitle,
    mustChangePassword: account.mustChangePassword,
    schoolId: school.id,
    schoolCode: school.schoolCode,
    schoolName: school.name,
    schoolLogoUrl: await assetUrl(school.logoStorageKey),
    profilePhotoUrl:
      account.role === "parent" ? null : await sidebarProfilePhotoUrl(school.id, account, session, children),
  }
  if (account.role !== "parent") {
    return base
  }
  return {
    ...base,
    linkedChildren: children,
    selectedStudent: selected,
  }
}

function accountRefs(account: lookup.ResolvedPortalAccount) {
  return {
    staffAccountId: account.role === "teacher" ? account.accountId : null,
    studentAccountId: account.role === "student" ? account.accountId : null,
    parentAccountId: account.role === "parent" ? account.accountId : null,
    driverAccountId: account.role === "driver" ? account.accountId : null,
  }
}

function accountIsActive(account: lookup.ResolvedPortalAccount): boolean {
  return account.status === "active"
}

async function issueSession(
  school: ResolvedSchool,
  account: lookup.ResolvedPortalAccount,
  meta: RequestMeta,
  options?: { selectedStudentId?: string | null; familyId?: string },
): Promise<IssuedPortalSession> {
  const refreshToken = createRefreshToken()
  const deadlines = sessionDeadlines("school_portal")
  const familyId = options?.familyId ?? randomUUID()
  let selectedStudentId = options?.selectedStudentId ?? null

  if (account.role === "parent") {
    const children = await parentChildren.listLinkedChildren(getDb(), school.id, account.entityId)
    if (!selectedStudentId) {
      selectedStudentId = parentChildren.pickDefaultChild(children)
    } else {
      await parentChildren.assertParentChildLink(getDb(), school.id, account.entityId, selectedStudentId)
    }
  }

  const session = await repo.insertSession(getDb(), {
    schoolId: school.id,
    role: account.role,
    ...accountRefs(account),
    selectedStudentId,
    refreshTokenHash: hashPortalRefreshToken(refreshToken, env.SCHOOL_ACCESS_TOKEN_SECRET),
    tokenFamilyId: familyId,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt: deadlines.idleExpiresAt,
    absoluteExpiresAt: deadlines.absoluteExpiresAt,
  })

  return {
    user: await publicUser(school, account, session),
    refreshToken,
    csrfToken: createCsrfToken(),
    accessToken: signPortalAccessToken(
      {
        sub: account.accountId,
        sid: session.id,
        fam: familyId,
        mcp: account.mustChangePassword,
        sch: school.id,
        ten: school.tenantId,
        rol: account.role,
        eid: account.entityId,
        ...(selectedStudentId ? { sel: selectedStudentId } : {}),
      },
      env.SCHOOL_ACCESS_TOKEN_SECRET,
    ),
    absoluteExpiresAt: deadlines.absoluteExpiresAt,
  }
}

export async function login(
  school: ResolvedSchool,
  input: { username: string; password: string; role: PortalRole },
  meta: RequestMeta,
): Promise<IssuedPortalSession> {
  assertSchoolOpen(school)
  const db = getDb()
  const usernameKey =
    input.role === "teacher"
      ? normalizeTeacherLoginUsername(input.username.trim())
      : input.username.trim()
  const since = new Date(Date.now() - ATTEMPT_WINDOW_MS)
  const attempts = await repo.countRecentAttempts(db, school.id, usernameKey, meta.ipAddress, since)
  if (attempts >= ATTEMPT_LIMIT) {
    throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Try again later.")
  }

  const account = await lookup.resolvePortalAccount(db, school.id, input.role, input.username)
  const passwordMatches = account
    ? await verifyPassword(input.password, account.passwordHash)
    : await verifyPassword(input.password, await dummyHash())

  if (!account || !accountIsActive(account) || !passwordMatches) {
    await repo.recordAttempt(db, school.id, usernameKey, meta.ipAddress)
    throw new ApiError(401, "INVALID_CREDENTIALS", GENERIC_LOGIN)
  }

  await repo.clearAttempts(db, school.id, usernameKey, meta.ipAddress)
  if (account.role === "teacher") {
    await repo.markStaffLogin(db, account.accountId)
  } else if (account.role === "student") {
    await repo.markStudentLogin(db, account.accountId)
  } else if (account.role === "driver") {
    await repo.markDriverLogin(db, account.accountId)
  } else {
    await repo.markParentLogin(db, account.accountId)
  }

  return issueSession(school, account, meta)
}

export async function reissueSessionFromId(
  school: ResolvedSchool,
  sessionId: string,
  meta: RequestMeta,
): Promise<IssuedPortalSession | null> {
  assertSchoolOpen(school)
  const db = getDb()
  const session = await repo.findSessionById(db, sessionId)
  if (!session || session.schoolId !== school.id || session.revokedAt || !sessionIsValid(session)) {
    return null
  }
  const account = await lookup.loadPortalAccountBySession(db, session)
  if (!account || !accountIsActive(account)) {
    return null
  }

  const absoluteExpiresAt = session.absoluteExpiresAt
  const idleExpiresAt = extendIdleDeadline("school_portal")
  await repo.revokeSession(db, session.id)
  const nextRefresh = createRefreshToken()
  const created = await repo.insertSession(db, {
    schoolId: school.id,
    role: session.role,
    staffAccountId: session.staffAccountId,
    studentAccountId: session.studentAccountId,
    parentAccountId: session.parentAccountId,
    driverAccountId: session.driverAccountId,
    selectedStudentId: session.selectedStudentId,
    refreshTokenHash: hashPortalRefreshToken(nextRefresh, env.SCHOOL_ACCESS_TOKEN_SECRET),
    tokenFamilyId: session.tokenFamilyId,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt: idleExpiresAt,
    absoluteExpiresAt,
  })

  return {
    user: await publicUser(school, account, created),
    refreshToken: nextRefresh,
    csrfToken: createCsrfToken(),
    accessToken: signPortalAccessToken(
      {
        sub: account.accountId,
        sid: created.id,
        fam: session.tokenFamilyId,
        mcp: account.mustChangePassword,
        sch: school.id,
        ten: school.tenantId,
        rol: account.role,
        eid: account.entityId,
        ...(created.selectedStudentId ? { sel: created.selectedStudentId } : {}),
      },
      env.SCHOOL_ACCESS_TOKEN_SECRET,
    ),
    absoluteExpiresAt,
  }
}

async function rotatePortalSession(
  school: ResolvedSchool,
  session: repo.PortalSession,
  meta: RequestMeta,
): Promise<IssuedPortalSession> {
  const db = getDb()
  const account = await lookup.loadPortalAccountBySession(db, session)
  if (!account || !accountIsActive(account)) {
    await repo.revokeFamily(db, session.tokenFamilyId)
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }

  const absoluteExpiresAt = session.absoluteExpiresAt
  const idleExpiresAt = extendIdleDeadline("school_portal")
  await repo.revokeSession(db, session.id)
  const nextRefresh = createRefreshToken()
  const created = await repo.insertSession(db, {
    schoolId: school.id,
    role: session.role,
    staffAccountId: session.staffAccountId,
    studentAccountId: session.studentAccountId,
    parentAccountId: session.parentAccountId,
    driverAccountId: session.driverAccountId,
    selectedStudentId: session.selectedStudentId,
    refreshTokenHash: hashPortalRefreshToken(nextRefresh, env.SCHOOL_ACCESS_TOKEN_SECRET),
    tokenFamilyId: session.tokenFamilyId,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt: idleExpiresAt,
    absoluteExpiresAt,
  })

  return {
    user: await publicUser(school, account, created),
    refreshToken: nextRefresh,
    csrfToken: createCsrfToken(),
    accessToken: signPortalAccessToken(
      {
        sub: account.accountId,
        sid: created.id,
        fam: session.tokenFamilyId,
        mcp: account.mustChangePassword,
        sch: school.id,
        ten: school.tenantId,
        rol: account.role,
        eid: account.entityId,
        ...(created.selectedStudentId ? { sel: created.selectedStudentId } : {}),
      },
      env.SCHOOL_ACCESS_TOKEN_SECRET,
    ),
    absoluteExpiresAt,
  }
}

function revokedWithinRefreshGrace(revokedAt: Date, now = Date.now()): boolean {
  if (!reuseDetectionEnabled()) {
    return false
  }
  return now - revokedAt.getTime() <= refreshGraceSeconds() * 1000
}

export async function refresh(school: ResolvedSchool, refreshToken: string, meta: RequestMeta): Promise<IssuedPortalSession> {
  assertSchoolOpen(school)
  const db = getDb()
  const session = await repo.findSessionByHash(db, hashPortalRefreshToken(refreshToken, env.SCHOOL_ACCESS_TOKEN_SECRET))
  if (!session || session.schoolId !== school.id) {
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }

  if (session.revokedAt) {
    if (revokedWithinRefreshGrace(session.revokedAt)) {
      const active = await repo.findActiveSessionInFamily(db, school.id, session.tokenFamilyId)
      if (active && sessionIsValid(active)) {
        return rotatePortalSession(school, active, meta)
      }
    }
    if (reuseDetectionEnabled()) {
      await repo.revokeFamily(db, session.tokenFamilyId)
    }
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }

  if (!sessionIsValid(session)) {
    await repo.revokeSession(db, session.id)
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }

  return rotatePortalSession(school, session, meta)
}

export async function logout(
  school: ResolvedSchool,
  input: { refreshToken?: string; sessionId?: string },
): Promise<void> {
  const db = getDb()
  let session = null
  if (input.refreshToken) {
    session = await repo.findSessionByHash(db, hashPortalRefreshToken(input.refreshToken, env.SCHOOL_ACCESS_TOKEN_SECRET))
  } else if (input.sessionId) {
    session = await repo.findSessionById(db, input.sessionId)
  }
  if (session && session.schoolId === school.id && !session.revokedAt) {
    await repo.revokeSession(db, session.id)
  }
}

export async function requireActivePortalSession(school: ResolvedSchool, sessionId: string, accountId: string) {
  const session = await repo.findSessionById(getDb(), sessionId)
  if (!session || session.schoolId !== school.id || !sessionIsValid(session)) {
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  const accountIdForSession =
    session.staffAccountId ??
    session.studentAccountId ??
    session.parentAccountId ??
    session.driverAccountId
  if (accountIdForSession !== accountId) {
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  const account = await lookup.loadPortalAccountBySession(getDb(), session)
  if (!account || account.status !== "active") {
    throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
  }
  return { session, account }
}

export async function currentUser(
  school: ResolvedSchool,
  sessionId: string,
  accountId: string,
): Promise<PublicPortalUser> {
  const { session, account } = await requireActivePortalSession(school, sessionId, accountId)
  return publicUser(school, account, session)
}

async function applyPassword(
  school: ResolvedSchool,
  account: lookup.ResolvedPortalAccount,
  newPassword: string,
  meta: RequestMeta,
): Promise<IssuedPortalSession> {
  try {
    assertPasswordPolicy(newPassword)
  } catch {
    throw new ApiError(400, "PASSWORD_POLICY", "Use at least 8 characters with a letter and a number.")
  }
  const hash = await hashPassword(newPassword)
  const db = getDb()
  if (account.role === "teacher") {
    await repo.updateStaffPassword(db, account.accountId, hash, false)
  } else if (account.role === "student") {
    await repo.updateStudentPassword(db, account.accountId, hash, false)
  } else if (account.role === "driver") {
    await repo.updateDriverPassword(db, account.accountId, hash, false)
  } else {
    await repo.updateParentPassword(db, account.accountId, hash, false)
  }
  const updated = await lookup.resolvePortalAccount(db, school.id, account.role, account.loginUsername)
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "The request could not be completed.")
  }
  return issueSession(school, { ...updated, mustChangePassword: false }, meta)
}

export async function changePassword(
  school: ResolvedSchool,
  accountId: string,
  sessionId: string,
  input: { currentPassword?: string; newPassword: string; confirmPassword?: string },
  meta: RequestMeta,
): Promise<IssuedPortalSession> {
  if (input.confirmPassword !== undefined && input.newPassword !== input.confirmPassword) {
    throw new ApiError(400, "VALIDATION_ERROR", "The passwords do not match.")
  }
  const { account } = await requireActivePortalSession(school, sessionId, accountId)
  if (account.mustChangePassword) {
    return applyPassword(school, account, input.newPassword, meta)
  }
  if (!input.currentPassword) {
    throw new ApiError(400, "VALIDATION_ERROR", "Enter the current password.")
  }
  const matches = await verifyPassword(input.currentPassword, account.passwordHash)
  if (!matches) {
    throw new ApiError(400, "INVALID_CREDENTIALS", "The current password is incorrect.")
  }
  return applyPassword(school, account, input.newPassword, meta)
}

export async function selectChild(
  school: ResolvedSchool,
  accountId: string,
  sessionId: string,
  studentId: string,
  meta: RequestMeta,
): Promise<IssuedPortalSession> {
  const { session, account } = await requireActivePortalSession(school, sessionId, accountId)
  if (account.role !== "parent") {
    throw new ApiError(400, "VALIDATION_ERROR", "Only parent accounts can switch child profiles.")
  }
  await parentChildren.assertParentChildLink(getDb(), school.id, account.entityId, studentId)
  await repo.revokeSession(getDb(), session.id)
  const updatedAccount = await lookup.loadPortalAccountBySession(getDb(), session)
  if (!updatedAccount) {
    throw new ApiError(500, "INTERNAL_ERROR", "The request could not be completed.")
  }
  return issueSession(school, updatedAccount, meta, {
    selectedStudentId: studentId,
    familyId: session.tokenFamilyId,
  })
}

export async function forgotTeacherPassword(
  school: ResolvedSchool,
  email: string,
  meta: RequestMeta,
): Promise<void> {
  assertSchoolOpen(school)
  const db = getDb()
  const loginUsername = normalizeTeacherLoginUsername(email.trim())
  const since = new Date(Date.now() - ATTEMPT_WINDOW_MS)
  const attempts = await repo.countRecentAttempts(db, school.id, loginUsername, meta.ipAddress, since)
  if (attempts >= ATTEMPT_LIMIT) {
    throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Try again later.")
  }
  await repo.recordAttempt(db, school.id, loginUsername, meta.ipAddress)

  const account = await lookup.resolvePortalAccount(db, school.id, "teacher", email)
  if (!account || account.status !== "active") {
    return
  }

  const recent = await repo.countTeacherResetsSince(db, account.accountId, new Date(Date.now() - 60 * 60 * 1000))
  if (recent >= RESET_HOUR_LIMIT) {
    return
  }
  const latest = await repo.latestTeacherReset(db, account.accountId)
  if (latest && Date.now() - latest.createdAt.getTime() < env.OTP_RESEND_COOLDOWN_SECONDS * 1000) {
    return
  }

  const otp = randomInt(0, 1_000_000).toString().padStart(6, "0")
  await repo.invalidateOpenTeacherResets(db, account.accountId)
  await repo.insertTeacherReset(db, {
    schoolId: school.id,
    staffAccountId: account.accountId,
    otpHash: hashPortalTeacherOtp(otp, env.SCHOOL_ACCESS_TOKEN_SECRET, school.id, account.accountId),
    expiresAt: new Date(Date.now() + env.OTP_TTL_SECONDS * 1000),
  })

  const text = [
    `Use this code to reset your Teacher Portal password for ${school.name}.`,
    ``,
    `Code: ${otp}`,
    `It expires in ${Math.round(env.OTP_TTL_SECONDS / 60)} minutes.`,
  ].join("\n")
  await enqueueEmail({
    priority: "critical",
    jobType: "auth.password_reset_otp",
    to: account.loginUsername,
    subject: `${school.name} teacher portal password reset`,
    text,
    html: `<p>Use this code to reset your Teacher Portal password for ${school.name}.</p><p><strong>${otp}</strong></p>`,
    idempotencyKey: `portal-teacher-otp:${account.accountId}:${Date.now()}`,
    schoolId: school.id,
    correlationId: meta.correlationId,
    devOnlyOtp: otp,
  })
}

export async function verifyTeacherResetOtp(school: ResolvedSchool, email: string, otp: string): Promise<string> {
  assertSchoolOpen(school)
  const db = getDb()
  const account = await lookup.resolvePortalAccount(db, school.id, "teacher", email)
  if (!account || account.status !== "active") {
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  const reset = await repo.latestTeacherReset(db, account.accountId)
  if (!reset || reset.consumedAt || reset.schoolId !== school.id || reset.verifiedAt) {
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  if (reset.expiresAt.getTime() <= Date.now()) {
    await repo.consumeTeacherReset(db, reset.id)
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  if (reset.attempts >= env.OTP_MAX_ATTEMPTS) {
    await repo.consumeTeacherReset(db, reset.id)
    throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Request a new code.")
  }
  if (!portalTeacherOtpMatches(otp, reset.otpHash, env.SCHOOL_ACCESS_TOKEN_SECRET, school.id, account.accountId)) {
    await repo.incrementTeacherResetAttempts(db, reset.id)
    throw new ApiError(400, "INVALID_OTP", "The code is invalid or has expired.")
  }
  const token = createResetToken()
  await repo.markTeacherResetVerified(
    db,
    reset.id,
    hashPortalResetToken(token, env.SCHOOL_ACCESS_TOKEN_SECRET),
    new Date(Date.now() + 10 * 60 * 1000),
  )
  return token
}

export async function resetTeacherPassword(
  school: ResolvedSchool,
  resetToken: string,
  newPassword: string,
  confirmPassword: string,
  meta: RequestMeta,
): Promise<IssuedPortalSession> {
  if (newPassword !== confirmPassword) {
    throw new ApiError(400, "VALIDATION_ERROR", "The passwords do not match.")
  }
  const db = getDb()
  const reset = await repo.findTeacherResetByTokenHash(db, hashPortalResetToken(resetToken, env.SCHOOL_ACCESS_TOKEN_SECRET))
  if (
    !reset ||
    reset.consumedAt ||
    !reset.verifiedAt ||
    reset.schoolId !== school.id ||
    !reset.resetTokenExpiresAt ||
    reset.resetTokenExpiresAt.getTime() <= Date.now()
  ) {
    throw new ApiError(400, "INVALID_RESET", "The password reset session is no longer valid.")
  }
  const account = await lookup.loadPortalAccountBySession(db, {
    role: "teacher",
    staffAccountId: reset.staffAccountId,
    studentAccountId: null,
    parentAccountId: null,
  })
  if (!account || account.status !== "active") {
    throw new ApiError(400, "INVALID_RESET", "The password reset session is no longer valid.")
  }
  const issued = await applyPassword(school, account, newPassword, meta)
  await repo.consumeTeacherReset(db, reset.id)
  return issued
}

export function neutralResetMessage(): string {
  return GENERIC_RESET
}