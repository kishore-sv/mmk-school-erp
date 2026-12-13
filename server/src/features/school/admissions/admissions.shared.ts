import { and, eq, sql } from "drizzle-orm"

import type { Database } from "../../../db"
import { getDb } from "../../../db"
import {
  admissionApplicationEvents,
  admissionApplications,
  schoolAdminAccounts,
  schoolAdminRolePermissions,
  schoolAdmissionApplicationCounters,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"

export type AdmissionApplicationStatus = (typeof admissionApplications.$inferSelect)["status"]

export const REVIEWABLE_STATUSES: AdmissionApplicationStatus[] = [
  "submitted",
  "under_review",
  "correction_required",
]

export const DECISION_STATUSES: AdmissionApplicationStatus[] = [
  "submitted",
  "under_review",
  "correction_required",
]

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ")
}

export function applicantDisplayName(first: string, last: string): string {
  return [first, last].filter(Boolean).join(" ").trim()
}

export async function nextApplicationNumber(tx: Database, schoolId: string): Promise<string> {
  const [existing] = await tx
    .select()
    .from(schoolAdmissionApplicationCounters)
    .where(eq(schoolAdmissionApplicationCounters.schoolId, schoolId))
    .limit(1)
  if (!existing) {
    await tx.insert(schoolAdmissionApplicationCounters).values({ schoolId, nextNumber: 2 })
    return "APP-00001"
  }
  const n = existing.nextNumber
  await tx
    .update(schoolAdmissionApplicationCounters)
    .set({ nextNumber: n + 1 })
    .where(eq(schoolAdmissionApplicationCounters.schoolId, schoolId))
  return `APP-${String(n).padStart(5, "0")}`
}

export async function assertNoDuplicateApplication(
  tx: Database,
  schoolId: string,
  input: {
    academicYearId: string
    gradeId: string
    applicantFirstName: string
    applicantLastName: string
    dateOfBirth: string
    excludeApplicationId?: string
  },
): Promise<void> {
  const first = normalizeName(input.applicantFirstName)
  const last = normalizeName(input.applicantLastName)
  const rows = await tx
    .select({ id: admissionApplications.id, status: admissionApplications.status })
    .from(admissionApplications)
    .where(
      and(
        eq(admissionApplications.schoolId, schoolId),
        eq(admissionApplications.academicYearId, input.academicYearId),
        eq(admissionApplications.dateOfBirth, input.dateOfBirth),
        sql`lower(trim(${admissionApplications.applicantFirstName})) = ${first}`,
        sql`lower(trim(${admissionApplications.applicantLastName})) = ${last}`,
        input.excludeApplicationId
          ? sql`${admissionApplications.id} <> ${input.excludeApplicationId}::uuid`
          : sql`true`,
      ),
    )
    .limit(1)
  const match = rows[0]
  if (match && match.status !== "withdrawn") {
    throw new ApiError(
      409,
      "DUPLICATE_APPLICATION",
      "An application already exists for this child for the selected admission year.",
    )
  }
}

export async function loadApplicationForSchool(school: ResolvedSchool, applicationId: string) {
  const db = getDb()
  const [row] = await db
    .select()
    .from(admissionApplications)
    .where(and(eq(admissionApplications.schoolId, school.id), eq(admissionApplications.id, applicationId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.")
  }
  return row
}

export function assertExpectedStatusVersion(
  current: { statusVersion: number; status: AdmissionApplicationStatus },
  expectedStatusVersion: number | undefined,
): void {
  if (expectedStatusVersion === undefined) {
    return
  }
  if (current.statusVersion !== expectedStatusVersion) {
    throw new ApiError(
      409,
      "STALE_STATE",
      "This application was updated by someone else. Refresh and try again.",
    )
  }
}

export async function insertApplicationEvent(
  tx: Database,
  input: {
    applicationId: string
    schoolId: string
    kind: string
    summary: string
    visibility: "parent_visible" | "admin_only"
    actorKind?: string | null
    actorId?: string | null
    actorLabel?: string | null
    metadata?: Record<string, unknown> | null
  },
): Promise<void> {
  await tx.insert(admissionApplicationEvents).values({
    applicationId: input.applicationId,
    schoolId: input.schoolId,
    kind: input.kind,
    summary: input.summary,
    visibility: input.visibility,
    actorKind: input.actorKind ?? null,
    actorId: input.actorId ?? null,
    actorLabel: input.actorLabel ?? null,
    metadata: input.metadata ?? null,
  })
}

export async function adminDisplayName(db: Database, adminId: string): Promise<string> {
  const [row] = await db
    .select({ fullName: schoolAdminAccounts.fullName })
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.id, adminId))
    .limit(1)
  if (!row?.fullName?.trim()) {
    return "Administrator"
  }
  return row.fullName.trim()
}

export async function resolveSchoolAdminsForEnquiryAlerts(
  db: Database,
  schoolId: string,
): Promise<{ kind: "school_admin"; recipientId: string }[]> {
  const superAdmins = await db
    .select({ id: schoolAdminAccounts.id })
    .from(schoolAdminAccounts)
    .where(
      and(
        eq(schoolAdminAccounts.schoolId, schoolId),
        eq(schoolAdminAccounts.status, "active"),
        eq(schoolAdminAccounts.isSuperAdmin, true),
      ),
    )

  const withRead = await db
    .select({ id: schoolAdminAccounts.id })
    .from(schoolAdminAccounts)
    .innerJoin(schoolAdminRolePermissions, eq(schoolAdminRolePermissions.roleId, schoolAdminAccounts.roleId))
    .where(
      and(
        eq(schoolAdminAccounts.schoolId, schoolId),
        eq(schoolAdminAccounts.status, "active"),
        eq(schoolAdminRolePermissions.resourceKey, "admission.enquiries"),
        eq(schoolAdminRolePermissions.canRead, true),
      ),
    )

  const seen = new Set<string>()
  const out: { kind: "school_admin"; recipientId: string }[] = []
  for (const row of [...superAdmins, ...withRead]) {
    if (seen.has(row.id)) {
      continue
    }
    seen.add(row.id)
    out.push({ kind: "school_admin", recipientId: row.id })
  }
  return out
}

export async function resolveSchoolAdminsForAdmissionAlerts(
  db: Database,
  schoolId: string,
): Promise<{ kind: "school_admin"; recipientId: string }[]> {
  const superAdmins = await db
    .select({ id: schoolAdminAccounts.id })
    .from(schoolAdminAccounts)
    .where(
      and(
        eq(schoolAdminAccounts.schoolId, schoolId),
        eq(schoolAdminAccounts.status, "active"),
        eq(schoolAdminAccounts.isSuperAdmin, true),
      ),
    )

  const withRead = await db
    .select({ id: schoolAdminAccounts.id })
    .from(schoolAdminAccounts)
    .innerJoin(schoolAdminRolePermissions, eq(schoolAdminRolePermissions.roleId, schoolAdminAccounts.roleId))
    .where(
      and(
        eq(schoolAdminAccounts.schoolId, schoolId),
        eq(schoolAdminAccounts.status, "active"),
        eq(schoolAdminRolePermissions.resourceKey, "admission.applications"),
        eq(schoolAdminRolePermissions.canRead, true),
      ),
    )

  const seen = new Set<string>()
  const out: { kind: "school_admin"; recipientId: string }[] = []
  for (const row of [...superAdmins, ...withRead]) {
    if (seen.has(row.id)) {
      continue
    }
    seen.add(row.id)
    out.push({ kind: "school_admin", recipientId: row.id })
  }
  return out
}

export function correctionOverdue(application: {
  status: AdmissionApplicationStatus
  correctionDeadline: string | null
}): boolean {
  if (application.status !== "correction_required" || !application.correctionDeadline) {
    return false
  }
  const today = new Date().toISOString().slice(0, 10)
  return application.correctionDeadline < today
}