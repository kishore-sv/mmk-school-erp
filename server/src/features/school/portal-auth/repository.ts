import { and, desc, eq, gt, isNull, sql } from "drizzle-orm"

import type { Database } from "../../../db"
import {
  driverAccounts,
  parentAccounts,
  portalLoginAttempts,
  portalSessions,
  portalTeacherPasswordResets,
  staffAccounts,
  studentAccounts,
} from "../../../db/schema"
import type { PortalRole } from "./token"

export type PortalSession = typeof portalSessions.$inferSelect

export async function countRecentAttempts(
  db: Database,
  schoolId: string,
  loginUsername: string,
  ipAddress: string,
  since: Date,
): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(portalLoginAttempts)
    .where(
      and(
        eq(portalLoginAttempts.schoolId, schoolId),
        eq(portalLoginAttempts.loginUsername, loginUsername),
        eq(portalLoginAttempts.ipAddress, ipAddress),
        gt(portalLoginAttempts.createdAt, since),
      ),
    )
  return row?.count ?? 0
}

export async function recordAttempt(
  db: Database,
  schoolId: string,
  loginUsername: string,
  ipAddress: string,
): Promise<void> {
  await db.insert(portalLoginAttempts).values({ schoolId, loginUsername, ipAddress })
}

export async function clearAttempts(
  db: Database,
  schoolId: string,
  loginUsername: string,
  ipAddress: string,
): Promise<void> {
  await db
    .delete(portalLoginAttempts)
    .where(
      and(
        eq(portalLoginAttempts.schoolId, schoolId),
        eq(portalLoginAttempts.loginUsername, loginUsername),
        eq(portalLoginAttempts.ipAddress, ipAddress),
      ),
    )
}

export async function insertSession(
  db: Database,
  values: {
    schoolId: string
    role: PortalRole
    staffAccountId?: string | null
    studentAccountId?: string | null
    parentAccountId?: string | null
    driverAccountId?: string | null
    selectedStudentId?: string | null
    refreshTokenHash: string
    tokenFamilyId: string
    userAgent: string | null
    ipAddress: string
    expiresAt: Date
    absoluteExpiresAt: Date
  },
): Promise<PortalSession> {
  const [session] = await db
    .insert(portalSessions)
    .values({
      schoolId: values.schoolId,
      role: values.role,
      staffAccountId: values.staffAccountId ?? null,
      studentAccountId: values.studentAccountId ?? null,
      parentAccountId: values.parentAccountId ?? null,
      driverAccountId: values.driverAccountId ?? null,
      selectedStudentId: values.selectedStudentId ?? null,
      refreshTokenHash: values.refreshTokenHash,
      tokenFamilyId: values.tokenFamilyId,
      userAgent: values.userAgent,
      ipAddress: values.ipAddress,
      expiresAt: values.expiresAt,
      absoluteExpiresAt: values.absoluteExpiresAt,
      lastUsedAt: new Date(),
    })
    .returning()
  if (!session) {
    throw new Error("PORTAL_SESSION_INSERT_FAILED")
  }
  return session
}

export async function findSessionByHash(db: Database, hash: string): Promise<PortalSession | null> {
  const [row] = await db.select().from(portalSessions).where(eq(portalSessions.refreshTokenHash, hash)).limit(1)
  return row ?? null
}

export async function findSessionById(db: Database, id: string): Promise<PortalSession | null> {
  const [row] = await db.select().from(portalSessions).where(eq(portalSessions.id, id)).limit(1)
  return row ?? null
}

export async function findActiveSessionInFamily(
  db: Database,
  schoolId: string,
  familyId: string,
): Promise<PortalSession | null> {
  const [row] = await db
    .select()
    .from(portalSessions)
    .where(
      and(
        eq(portalSessions.schoolId, schoolId),
        eq(portalSessions.tokenFamilyId, familyId),
        isNull(portalSessions.revokedAt),
      ),
    )
    .orderBy(desc(portalSessions.createdAt))
    .limit(1)
  return row ?? null
}

export async function revokeSession(db: Database, id: string): Promise<void> {
  await db.update(portalSessions).set({ revokedAt: new Date() }).where(eq(portalSessions.id, id))
}

export async function revokeFamily(db: Database, familyId: string): Promise<void> {
  await db
    .update(portalSessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(portalSessions.tokenFamilyId, familyId), isNull(portalSessions.revokedAt)))
}

export async function updateSessionIdle(db: Database, id: string, expiresAt: Date): Promise<void> {
  await db
    .update(portalSessions)
    .set({ expiresAt, lastUsedAt: new Date() })
    .where(eq(portalSessions.id, id))
}

export async function updateSelectedStudent(db: Database, sessionId: string, studentId: string | null): Promise<void> {
  await db.update(portalSessions).set({ selectedStudentId: studentId }).where(eq(portalSessions.id, sessionId))
}

export async function markStaffLogin(db: Database, id: string): Promise<void> {
  await db.update(staffAccounts).set({ lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(staffAccounts.id, id))
}

export async function markStudentLogin(db: Database, id: string): Promise<void> {
  await db
    .update(studentAccounts)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(studentAccounts.id, id))
}

export async function markParentLogin(db: Database, id: string): Promise<void> {
  await db
    .update(parentAccounts)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(parentAccounts.id, id))
}

export async function markDriverLogin(db: Database, id: string): Promise<void> {
  await db
    .update(driverAccounts)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(driverAccounts.id, id))
}

export async function updateDriverPassword(db: Database, id: string, hash: string, mustChangePassword: boolean): Promise<void> {
  await db
    .update(driverAccounts)
    .set({ passwordHash: hash, mustChangePassword, updatedAt: new Date() })
    .where(eq(driverAccounts.id, id))
}

export async function updateStaffPassword(db: Database, id: string, hash: string, mustChangePassword: boolean): Promise<void> {
  await db
    .update(staffAccounts)
    .set({ passwordHash: hash, mustChangePassword, updatedAt: new Date() })
    .where(eq(staffAccounts.id, id))
}

export async function updateStudentPassword(db: Database, id: string, hash: string, mustChangePassword: boolean): Promise<void> {
  await db
    .update(studentAccounts)
    .set({ passwordHash: hash, mustChangePassword, updatedAt: new Date() })
    .where(eq(studentAccounts.id, id))
}

export async function updateParentPassword(db: Database, id: string, hash: string, mustChangePassword: boolean): Promise<void> {
  await db
    .update(parentAccounts)
    .set({ passwordHash: hash, mustChangePassword, updatedAt: new Date() })
    .where(eq(parentAccounts.id, id))
}

export async function latestTeacherReset(db: Database, staffAccountId: string) {
  const [row] = await db
    .select()
    .from(portalTeacherPasswordResets)
    .where(eq(portalTeacherPasswordResets.staffAccountId, staffAccountId))
    .orderBy(desc(portalTeacherPasswordResets.createdAt))
    .limit(1)
  return row ?? null
}

export async function countTeacherResetsSince(db: Database, staffAccountId: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(portalTeacherPasswordResets)
    .where(and(eq(portalTeacherPasswordResets.staffAccountId, staffAccountId), gt(portalTeacherPasswordResets.createdAt, since)))
  return row?.count ?? 0
}

export async function invalidateOpenTeacherResets(db: Database, staffAccountId: string): Promise<void> {
  await db
    .update(portalTeacherPasswordResets)
    .set({ consumedAt: new Date() })
    .where(and(eq(portalTeacherPasswordResets.staffAccountId, staffAccountId), isNull(portalTeacherPasswordResets.consumedAt)))
}

export async function insertTeacherReset(
  db: Database,
  values: {
    schoolId: string
    staffAccountId: string
    otpHash: string
    expiresAt: Date
  },
) {
  const [row] = await db.insert(portalTeacherPasswordResets).values(values).returning()
  return row!
}

export async function incrementTeacherResetAttempts(db: Database, id: string): Promise<void> {
  await db
    .update(portalTeacherPasswordResets)
    .set({ attempts: sql`${portalTeacherPasswordResets.attempts} + 1` })
    .where(eq(portalTeacherPasswordResets.id, id))
}

export async function consumeTeacherReset(db: Database, id: string): Promise<void> {
  await db.update(portalTeacherPasswordResets).set({ consumedAt: new Date() }).where(eq(portalTeacherPasswordResets.id, id))
}

export async function markTeacherResetVerified(
  db: Database,
  id: string,
  resetTokenHash: string,
  resetTokenExpiresAt: Date,
): Promise<void> {
  await db
    .update(portalTeacherPasswordResets)
    .set({ verifiedAt: new Date(), resetTokenHash, resetTokenExpiresAt })
    .where(eq(portalTeacherPasswordResets.id, id))
}

export async function findTeacherResetByTokenHash(db: Database, hash: string) {
  const [row] = await db
    .select()
    .from(portalTeacherPasswordResets)
    .where(eq(portalTeacherPasswordResets.resetTokenHash, hash))
    .limit(1)
  return row ?? null
}