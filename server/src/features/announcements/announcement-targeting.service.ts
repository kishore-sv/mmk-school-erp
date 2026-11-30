import { and, eq, inArray, sql } from "drizzle-orm"

import type { Database } from "../../db"
import { getDb } from "../../db"
import type { AnnouncementTargetingJson } from "../../db/schema"
import {
  announcementRecipients,
  parentAccounts,
  schoolAdminAccounts,
  schools,
  staffAccounts,
  studentAccounts,
  studentEnrollments,
} from "../../db/schema"
import { ApiError } from "../platform/errors"
import type { RecipientKind } from "../realtime/recipient"

export type ResolvedAnnouncementRecipient = {
  schoolId: string
  tenantId: string
  kind: RecipientKind
  recipientId: string
}

const BATCH_SIZE = 500

function dedupeRecipients(rows: ResolvedAnnouncementRecipient[]): ResolvedAnnouncementRecipient[] {
  const seen = new Set<string>()
  const out: ResolvedAnnouncementRecipient[] = []
  for (const row of rows) {
    const key = `${row.kind}:${row.recipientId}`
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    out.push(row)
  }
  return out
}

export async function validateSchoolTargetingForPlatform(
  targeting: AnnouncementTargetingJson,
  allowedSchoolIds?: string[],
): Promise<string[]> {
  const mode = targeting.schoolMode ?? "selected"
  const db = getDb()
  if (mode === "all_active") {
    const rows = await db
      .select({ id: schools.id })
      .from(schools)
      .where(and(eq(schools.status, "active"), sql`${schools.archivedAt} IS NULL`))
    return rows.map((r) => r.id)
  }
  const ids = targeting.schoolIds ?? []
  if (ids.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Select at least one school.")
  }
  const rows = await db
    .select({ id: schools.id, status: schools.status })
    .from(schools)
    .where(inArray(schools.id, ids))
  if (rows.length !== ids.length) {
    throw new ApiError(400, "VALIDATION_ERROR", "One or more schools were not found.")
  }
  for (const row of rows) {
    if (row.status !== "active") {
      throw new ApiError(400, "VALIDATION_ERROR", "Only active schools can be targeted.")
    }
  }
  if (allowedSchoolIds) {
    for (const id of ids) {
      if (!allowedSchoolIds.includes(id)) {
        throw new ApiError(403, "FORBIDDEN", "You cannot target schools outside your scope.")
      }
    }
  }
  return ids
}

async function loadSchoolTenants(db: Database, schoolIds: string[]): Promise<Map<string, string>> {
  if (schoolIds.length === 0) {
    return new Map()
  }
  const rows = await db
    .select({ id: schools.id, tenantId: schools.tenantId })
    .from(schools)
    .where(inArray(schools.id, schoolIds))
  return new Map(rows.map((r) => [r.id, r.tenantId]))
}

async function resolveSchoolAdmins(db: Database, schoolIds: string[]): Promise<ResolvedAnnouncementRecipient[]> {
  if (schoolIds.length === 0) {
    return []
  }
  const tenants = await loadSchoolTenants(db, schoolIds)
  const rows = await db
    .select({ id: schoolAdminAccounts.id, schoolId: schoolAdminAccounts.schoolId })
    .from(schoolAdminAccounts)
    .where(and(inArray(schoolAdminAccounts.schoolId, schoolIds), eq(schoolAdminAccounts.status, "active")))
  return rows.map((row) => ({
    schoolId: row.schoolId,
    tenantId: tenants.get(row.schoolId)!,
    kind: "school_admin",
    recipientId: row.id,
  }))
}

async function resolveTeachers(db: Database, schoolIds: string[]): Promise<ResolvedAnnouncementRecipient[]> {
  if (schoolIds.length === 0) {
    return []
  }
  const tenants = await loadSchoolTenants(db, schoolIds)
  const rows = await db
    .select({ id: staffAccounts.id, schoolId: staffAccounts.schoolId })
    .from(staffAccounts)
    .where(and(inArray(staffAccounts.schoolId, schoolIds), eq(staffAccounts.status, "active")))
  return rows.map((row) => ({
    schoolId: row.schoolId,
    tenantId: tenants.get(row.schoolId)!,
    kind: "portal_teacher",
    recipientId: row.id,
  }))
}

async function resolveParents(db: Database, schoolIds: string[]): Promise<ResolvedAnnouncementRecipient[]> {
  if (schoolIds.length === 0) {
    return []
  }
  const tenants = await loadSchoolTenants(db, schoolIds)
  const rows = await db
    .select({ id: parentAccounts.id, schoolId: parentAccounts.schoolId })
    .from(parentAccounts)
    .where(and(inArray(parentAccounts.schoolId, schoolIds), eq(parentAccounts.status, "active")))
  return rows.map((row) => ({
    schoolId: row.schoolId,
    tenantId: tenants.get(row.schoolId)!,
    kind: "portal_parent",
    recipientId: row.id,
  }))
}

async function resolveStudents(
  db: Database,
  schoolIds: string[],
  classSections?: Array<{ gradeId: string; sectionId: string }>,
): Promise<ResolvedAnnouncementRecipient[]> {
  if (schoolIds.length === 0) {
    return []
  }
  const tenants = await loadSchoolTenants(db, schoolIds)
  const conditions = [
    inArray(studentAccounts.schoolId, schoolIds),
    eq(studentAccounts.status, "active"),
  ]
  if (classSections && classSections.length > 0) {
    const enrollmentStudentIds = await db
      .select({ studentId: studentEnrollments.studentId })
      .from(studentEnrollments)
      .where(
        and(
          inArray(studentEnrollments.schoolId, schoolIds),
          eq(studentEnrollments.status, "active"),
          sql`(${sql.join(
            classSections.map(
              (cs) =>
                sql`(${studentEnrollments.gradeId} = ${cs.gradeId} AND ${studentEnrollments.sectionId} = ${cs.sectionId})`,
            ),
            sql` OR `,
          )})`,
        ),
      )
    const studentIds = [...new Set(enrollmentStudentIds.map((r) => r.studentId))]
    if (studentIds.length === 0) {
      return []
    }
    const rows = await db
      .select({ id: studentAccounts.id, schoolId: studentAccounts.schoolId })
      .from(studentAccounts)
      .where(and(...conditions, inArray(studentAccounts.studentId, studentIds)))
    return rows.map((row) => ({
      schoolId: row.schoolId,
      tenantId: tenants.get(row.schoolId)!,
      kind: "portal_student",
      recipientId: row.id,
    }))
  }
  const rows = await db
    .select({ id: studentAccounts.id, schoolId: studentAccounts.schoolId })
    .from(studentAccounts)
    .where(and(...conditions))
  return rows.map((row) => ({
    schoolId: row.schoolId,
    tenantId: tenants.get(row.schoolId)!,
    kind: "portal_student",
    recipientId: row.id,
  }))
}

export async function resolveAnnouncementRecipients(input: {
  scope: "school" | "platform"
  schoolId?: string | null
  targeting: AnnouncementTargetingJson
  validateSchoolIds?: string[]
}): Promise<{ recipients: ResolvedAnnouncementRecipient[]; schoolIds: string[] }> {
  const audiences = input.targeting.audiences ?? []
  if (audiences.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Select at least one audience.")
  }

  const db = getDb()
  let schoolIds: string[]
  if (input.scope === "school") {
    if (!input.schoolId) {
      throw new ApiError(400, "VALIDATION_ERROR", "School context is required.")
    }
  if (input.targeting.schoolIds?.length) {
      for (const id of input.targeting.schoolIds) {
        if (id !== input.schoolId) {
          throw new ApiError(403, "FORBIDDEN", "School announcements cannot target other schools.")
        }
      }
    }
    schoolIds = [input.schoolId]
  } else {
    schoolIds = await validateSchoolTargetingForPlatform(input.targeting, input.validateSchoolIds)
  }

  const parts: ResolvedAnnouncementRecipient[] = []
  if (audiences.includes("school_admin")) {
    parts.push(...(await resolveSchoolAdmins(db, schoolIds)))
  }
  if (audiences.includes("portal_teacher")) {
    parts.push(...(await resolveTeachers(db, schoolIds)))
  }
  if (audiences.includes("portal_parent")) {
    parts.push(...(await resolveParents(db, schoolIds)))
  }
  if (audiences.includes("portal_student")) {
    parts.push(...(await resolveStudents(db, schoolIds, input.targeting.classSections)))
  }

  const recipients = dedupeRecipients(parts)
  return { recipients, schoolIds }
}

export async function countAnnouncementRecipients(input: Parameters<typeof resolveAnnouncementRecipients>[0]) {
  const { recipients } = await resolveAnnouncementRecipients(input)
  return recipients.length
}

export async function insertAnnouncementRecipientsBatched(
  db: Database,
  announcementId: string,
  recipients: ResolvedAnnouncementRecipient[],
): Promise<number> {
  let inserted = 0
  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const batch = recipients.slice(i, i + BATCH_SIZE)
    if (batch.length === 0) {
      continue
    }
    const rows = await db
      .insert(announcementRecipients)
      .values(
        batch.map((r) => ({
          announcementId,
          schoolId: r.schoolId,
          tenantId: r.tenantId,
          recipientKind: r.kind,
          recipientId: r.recipientId,
        })),
      )
      .onConflictDoNothing({
        target: [
          announcementRecipients.announcementId,
          announcementRecipients.recipientKind,
          announcementRecipients.recipientId,
        ],
      })
      .returning({ id: announcementRecipients.id })
    inserted += rows.length
  }
  return inserted
}