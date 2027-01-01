import { and, eq } from "drizzle-orm"

import type { Database } from "../../../db"
import {
  driverAccounts,
  parentAccounts,
  parentProfiles,
  staffAccounts,
  staffProfiles,
  studentAccounts,
  students,
  transportDrivers,
} from "../../../db/schema"
import { normalizeDriverLoginUsername } from "../transport/transport-drivers.service"
import { normalizeTeacherLoginUsername } from "../teachers/teacher-credentials"
import type { PortalRole } from "./token"

export type ResolvedPortalAccount =
  | {
      role: "teacher"
      accountId: string
      entityId: string
      loginUsername: string
      passwordHash: string
      mustChangePassword: boolean
      status: "active" | "disabled"
      displayName: string
      subtitle: string
    }
  | {
      role: "student"
      accountId: string
      entityId: string
      loginUsername: string
      passwordHash: string
      mustChangePassword: boolean
      status: "active" | "disabled"
      displayName: string
      subtitle: string
    }
  | {
      role: "parent"
      accountId: string
      entityId: string
      loginUsername: string
      passwordHash: string
      mustChangePassword: boolean
      status: "active" | "disabled"
      displayName: string
      subtitle: string
    }
  | {
      role: "driver"
      accountId: string
      entityId: string
      loginUsername: string
      passwordHash: string
      mustChangePassword: boolean
      status: "active" | "disabled" | "locked"
      displayName: string
      subtitle: string
    }

function normalizeUsername(role: PortalRole, username: string): string {
  const trimmed = username.trim()
  if (role === "teacher") {
    return normalizeTeacherLoginUsername(trimmed)
  }
  if (role === "driver") {
    return normalizeDriverLoginUsername(trimmed)
  }
  return trimmed
}

export async function resolvePortalAccount(
  db: Database,
  schoolId: string,
  role: PortalRole,
  username: string,
): Promise<ResolvedPortalAccount | null> {
  const loginUsername = normalizeUsername(role, username)

  if (role === "teacher") {
    const [row] = await db
      .select({
        account: staffAccounts,
        staff: staffProfiles,
      })
      .from(staffAccounts)
      .innerJoin(staffProfiles, eq(staffProfiles.id, staffAccounts.staffId))
      .where(and(eq(staffAccounts.schoolId, schoolId), eq(staffAccounts.loginUsername, loginUsername)))
      .limit(1)
    if (!row) {
      return null
    }
    return {
      role: "teacher",
      accountId: row.account.id,
      entityId: row.staff.id,
      loginUsername: row.account.loginUsername,
      passwordHash: row.account.passwordHash,
      mustChangePassword: row.account.mustChangePassword,
      status: row.account.status as "active" | "disabled",
      displayName: row.staff.displayName,
      subtitle: row.account.loginUsername,
    }
  }

  if (role === "driver") {
    const [row] = await db
      .select({
        account: driverAccounts,
        driver: transportDrivers,
      })
      .from(driverAccounts)
      .innerJoin(transportDrivers, eq(transportDrivers.id, driverAccounts.driverId))
      .where(and(eq(driverAccounts.schoolId, schoolId), eq(driverAccounts.loginUsername, loginUsername)))
      .limit(1)
    if (!row) {
      return null
    }
    return {
      role: "driver",
      accountId: row.account.id,
      entityId: row.driver.id,
      loginUsername: row.account.loginUsername,
      passwordHash: row.account.passwordHash,
      mustChangePassword: row.account.mustChangePassword,
      status: row.account.status as "active" | "disabled" | "locked",
      displayName: row.driver.name,
      subtitle: row.account.loginUsername,
    }
  }

  if (role === "student") {
    const [row] = await db
      .select({
        account: studentAccounts,
        student: students,
      })
      .from(studentAccounts)
      .innerJoin(students, eq(students.id, studentAccounts.studentId))
      .where(and(eq(studentAccounts.schoolId, schoolId), eq(studentAccounts.loginUsername, loginUsername)))
      .limit(1)
    if (!row) {
      return null
    }
    return {
      role: "student",
      accountId: row.account.id,
      entityId: row.student.id,
      loginUsername: row.account.loginUsername,
      passwordHash: row.account.passwordHash,
      mustChangePassword: row.account.mustChangePassword,
      status: row.account.status as "active" | "disabled",
      displayName: row.student.displayName,
      subtitle: row.account.loginUsername,
    }
  }

  const [row] = await db
    .select({
      account: parentAccounts,
      parent: parentProfiles,
    })
    .from(parentAccounts)
    .innerJoin(parentProfiles, eq(parentProfiles.id, parentAccounts.parentProfileId))
    .where(and(eq(parentAccounts.schoolId, schoolId), eq(parentAccounts.loginUsername, loginUsername)))
    .limit(1)
  if (!row) {
    return null
  }
  return {
    role: "parent",
    accountId: row.account.id,
    entityId: row.parent.id,
    loginUsername: row.account.loginUsername,
    passwordHash: row.account.passwordHash,
    mustChangePassword: row.account.mustChangePassword,
    status: row.account.status as "active" | "disabled",
    displayName: row.parent.fullName,
    subtitle: row.account.loginUsername,
  }
}

export async function loadPortalAccountBySession(
  db: Database,
  session: {
    role: PortalRole
    staffAccountId: string | null
    studentAccountId: string | null
    parentAccountId: string | null
    driverAccountId: string | null
  },
): Promise<ResolvedPortalAccount | null> {
  if (session.role === "teacher" && session.staffAccountId) {
    const [row] = await db
      .select({ account: staffAccounts, staff: staffProfiles })
      .from(staffAccounts)
      .innerJoin(staffProfiles, eq(staffProfiles.id, staffAccounts.staffId))
      .where(eq(staffAccounts.id, session.staffAccountId))
      .limit(1)
    if (!row) {
      return null
    }
    return {
      role: "teacher",
      accountId: row.account.id,
      entityId: row.staff.id,
      loginUsername: row.account.loginUsername,
      passwordHash: row.account.passwordHash,
      mustChangePassword: row.account.mustChangePassword,
      status: row.account.status as "active" | "disabled",
      displayName: row.staff.displayName,
      subtitle: row.account.loginUsername,
    }
  }
  if (session.role === "student" && session.studentAccountId) {
    const [row] = await db
      .select({ account: studentAccounts, student: students })
      .from(studentAccounts)
      .innerJoin(students, eq(students.id, studentAccounts.studentId))
      .where(eq(studentAccounts.id, session.studentAccountId))
      .limit(1)
    if (!row) {
      return null
    }
    return {
      role: "student",
      accountId: row.account.id,
      entityId: row.student.id,
      loginUsername: row.account.loginUsername,
      passwordHash: row.account.passwordHash,
      mustChangePassword: row.account.mustChangePassword,
      status: row.account.status as "active" | "disabled",
      displayName: row.student.displayName,
      subtitle: row.account.loginUsername,
    }
  }
  if (session.role === "driver" && session.driverAccountId) {
    const [row] = await db
      .select({ account: driverAccounts, driver: transportDrivers })
      .from(driverAccounts)
      .innerJoin(transportDrivers, eq(transportDrivers.id, driverAccounts.driverId))
      .where(eq(driverAccounts.id, session.driverAccountId))
      .limit(1)
    if (!row) {
      return null
    }
    return {
      role: "driver",
      accountId: row.account.id,
      entityId: row.driver.id,
      loginUsername: row.account.loginUsername,
      passwordHash: row.account.passwordHash,
      mustChangePassword: row.account.mustChangePassword,
      status: row.account.status as "active" | "disabled" | "locked",
      displayName: row.driver.name,
      subtitle: row.account.loginUsername,
    }
  }
  if (session.role === "parent" && session.parentAccountId) {
    const [row] = await db
      .select({ account: parentAccounts, parent: parentProfiles })
      .from(parentAccounts)
      .innerJoin(parentProfiles, eq(parentProfiles.id, parentAccounts.parentProfileId))
      .where(eq(parentAccounts.id, session.parentAccountId))
      .limit(1)
    if (!row) {
      return null
    }
    return {
      role: "parent",
      accountId: row.account.id,
      entityId: row.parent.id,
      loginUsername: row.account.loginUsername,
      passwordHash: row.account.passwordHash,
      mustChangePassword: row.account.mustChangePassword,
      status: row.account.status as "active" | "disabled",
      displayName: row.parent.fullName,
      subtitle: row.account.loginUsername,
    }
  }
  return null
}