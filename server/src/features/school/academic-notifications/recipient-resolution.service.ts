import { and, eq, inArray } from "drizzle-orm"

import type { Database } from "../../../db"
import { getDb } from "../../../db"
import {
  guardianRelationships,
  parentAccounts,
  staffAccounts,
  studentAccounts,
  studentEnrollments,
} from "../../../db/schema"
import type { TrustedRecipientInput } from "../../realtime/notifications/notification-create.service"

export function dedupeTrustedRecipients(recipients: TrustedRecipientInput[]): TrustedRecipientInput[] {
  const seen = new Set<string>()
  const out: TrustedRecipientInput[] = []
  for (const row of recipients) {
    const key = `${row.kind}:${row.recipientId}`
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    out.push(row)
  }
  return out
}

export async function resolveStudentPortalAccounts(
  db: Database,
  schoolId: string,
  studentIds: string[],
): Promise<TrustedRecipientInput[]> {
  if (studentIds.length === 0) {
    return []
  }
  const rows = await db
    .select({ id: studentAccounts.id })
    .from(studentAccounts)
    .where(
      and(
        eq(studentAccounts.schoolId, schoolId),
        eq(studentAccounts.status, "active"),
        inArray(studentAccounts.studentId, studentIds),
      ),
    )
  return rows.map((row) => ({ kind: "portal_student", recipientId: row.id }))
}

export async function resolveGuardianPortalAccounts(
  db: Database,
  schoolId: string,
  studentIds: string[],
): Promise<TrustedRecipientInput[]> {
  if (studentIds.length === 0) {
    return []
  }
  const links = await db
    .select({ parentAccountId: parentAccounts.id })
    .from(guardianRelationships)
    .innerJoin(parentAccounts, eq(parentAccounts.parentProfileId, guardianRelationships.parentProfileId))
    .where(
      and(
        eq(guardianRelationships.schoolId, schoolId),
        eq(guardianRelationships.status, "active"),
        eq(parentAccounts.schoolId, schoolId),
        eq(parentAccounts.status, "active"),
        inArray(guardianRelationships.studentId, studentIds),
      ),
    )
  const unique = [...new Set(links.map((row) => row.parentAccountId))]
  return unique.map((id) => ({ kind: "portal_parent", recipientId: id }))
}

export async function resolveTeacherPortalAccounts(
  db: Database,
  schoolId: string,
  staffProfileIds: string[],
): Promise<TrustedRecipientInput[]> {
  if (staffProfileIds.length === 0) {
    return []
  }
  const rows = await db
    .select({ id: staffAccounts.id })
    .from(staffAccounts)
    .where(
      and(
        eq(staffAccounts.schoolId, schoolId),
        eq(staffAccounts.status, "active"),
        inArray(staffAccounts.staffId, staffProfileIds),
      ),
    )
  return rows.map((row) => ({ kind: "portal_teacher", recipientId: row.id }))
}

export async function resolveSectionStudentIds(
  db: Database,
  schoolId: string,
  academicYearId: string,
  sectionId: string,
): Promise<string[]> {
  const rows = await db
    .select({ studentId: studentEnrollments.studentId })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.sectionId, sectionId),
        eq(studentEnrollments.status, "active"),
      ),
    )
  return [...new Set(rows.map((row) => row.studentId))]
}

export async function resolveTimetableChangeRecipients(input: {
  schoolId: string
  academicYearId: string
  sectionIds: string[]
  teacherStaffProfileIds: string[]
  executor?: Database
}): Promise<TrustedRecipientInput[]> {
  const db = input.executor ?? getDb()
  const studentIdSet = new Set<string>()
  for (const sectionId of input.sectionIds) {
    const ids = await resolveSectionStudentIds(db, input.schoolId, input.academicYearId, sectionId)
    for (const id of ids) {
      studentIdSet.add(id)
    }
  }
  const studentIds = [...studentIdSet]
  const parts = await Promise.all([
    resolveStudentPortalAccounts(db, input.schoolId, studentIds),
    resolveGuardianPortalAccounts(db, input.schoolId, studentIds),
    resolveTeacherPortalAccounts(db, input.schoolId, input.teacherStaffProfileIds),
  ])
  return dedupeTrustedRecipients(parts.flat())
}

export async function resolveTeacherAttendanceRecipient(
  db: Database,
  schoolId: string,
  staffProfileId: string,
): Promise<TrustedRecipientInput | null> {
  const rows = await resolveTeacherPortalAccounts(db, schoolId, [staffProfileId])
  return rows[0] ?? null
}