import { and, asc, count, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { peopleImportBatches, peopleImportRows } from "../../../db/schema"
import { parseSpreadsheetUpload } from "../../../lib/spreadsheet/parse-upload"
import { assertUniqueHeaders } from "../../../lib/spreadsheet/resolve-academic"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { csvWithBom } from "../../../lib/spreadsheet/csv"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { createStudent } from "../students/students.service"
import { createTeacher } from "../teachers/teachers.service"

import { REQUIRED_STUDENT_IMPORT_HEADERS, REQUIRED_TEACHER_IMPORT_HEADERS } from "./fields"
import {
  loadStudentImportContext,
  validateStudentImportRow,
} from "./student-import-mapper"
import { loadTeacherImportContext, validateTeacherImportRow } from "./teacher-import-mapper"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

type MappedPayload =
  | {
      kind: "student"
      body: import("./student-import-mapper").StudentMappedRow["body"]
      initialPassword?: string
      photoUrl?: string
      parentsToCreate: number
      parentsToLink: number
    }
  | {
      kind: "teacher"
      body: import("./teacher-import-mapper").TeacherMappedRow["body"]
      initialPassword?: string
      photoUrl?: string
    }

function summarizeCounts(rows: Array<{ status: string }>) {
  return {
    total: rows.length,
    valid: rows.filter((r) => r.status === "valid").length,
    warnings: rows.filter((r) => r.status === "warning").length,
    errors: rows.filter((r) => r.status === "error").length,
    duplicates: rows.filter((r) => r.status === "duplicate").length,
  }
}

export async function previewStudentImport(
  school: ResolvedSchool,
  adminId: string,
  file: { buffer: Buffer; originalname: string; mimetype?: string },
) {
  const parsed = await parseSpreadsheetUpload(file.buffer, file.originalname, file.mimetype)
  assertUniqueHeaders(parsed.headers, REQUIRED_STUDENT_IMPORT_HEADERS)

  const ctx = await loadStudentImportContext(school.id)
  const fileAdmissionSeen = new Map<string, number>()
  const fileRollSeen = new Map<string, number>()
  const results = parsed.rows.map((row, index) => {
    const rowNumber = index + 2
    const validation = validateStudentImportRow(row, rowNumber, ctx, fileAdmissionSeen, fileRollSeen)
    return { rowNumber, row, validation }
  })

  const summary = summarizeCounts(results.map((r) => ({ status: r.validation.status })))
  const db = getDb()
  const batchId = await db.transaction(async (tx) => {
    const [batch] = await tx
      .insert(peopleImportBatches)
      .values({
        schoolId: school.id,
        actorAdminId: adminId,
        kind: "student",
        status: "previewed",
        originalFilename: file.originalname,
        summary,
        totalRows: summary.total,
        validRows: summary.valid,
        warningRows: summary.warnings,
        errorRows: summary.errors,
        duplicateRows: summary.duplicates,
      })
      .returning({ id: peopleImportBatches.id })

    if (!batch) {
      throw new ApiError(500, "INTERNAL_ERROR", "Import preview could not be saved.")
    }

    if (results.length > 0) {
      await tx.insert(peopleImportRows).values(
        results.map((r) => ({
          batchId: batch.id,
          schoolId: school.id,
          rowNumber: r.rowNumber,
          originalValues: r.row,
          mappedPayload: r.validation.mapped
            ? ({
                kind: "student",
                body: r.validation.mapped.body,
                initialPassword: r.validation.mapped.initialPassword,
                photoUrl: r.validation.mapped.photoUrl,
                parentsToCreate: r.validation.mapped.parentsToCreate,
                parentsToLink: r.validation.mapped.parentsToLink,
              } satisfies MappedPayload)
            : null,
          status: r.validation.status,
          issues: r.validation.issues,
          previewLabel: r.validation.mapped?.previewLabel ?? null,
        })),
      )
    }
    return batch.id
  })

  return { batchId, summary }
}

export async function previewTeacherImport(
  school: ResolvedSchool,
  adminId: string,
  file: { buffer: Buffer; originalname: string; mimetype?: string },
) {
  const parsed = await parseSpreadsheetUpload(file.buffer, file.originalname, file.mimetype)
  assertUniqueHeaders(parsed.headers, REQUIRED_TEACHER_IMPORT_HEADERS)

  const ctx = await loadTeacherImportContext(school.id)
  const fileEmailSeen = new Map<string, number>()
  const fileEmployeeSeen = new Map<string, number>()
  const results = parsed.rows.map((row, index) => {
    const rowNumber = index + 2
    const validation = validateTeacherImportRow(row, rowNumber, ctx, fileEmailSeen, fileEmployeeSeen)
    return { rowNumber, row, validation }
  })

  const summary = summarizeCounts(results.map((r) => ({ status: r.validation.status })))
  const db = getDb()
  const batchId = await db.transaction(async (tx) => {
    const [batch] = await tx
      .insert(peopleImportBatches)
      .values({
        schoolId: school.id,
        actorAdminId: adminId,
        kind: "teacher",
        status: "previewed",
        originalFilename: file.originalname,
        summary,
        totalRows: summary.total,
        validRows: summary.valid,
        warningRows: summary.warnings,
        errorRows: summary.errors,
        duplicateRows: summary.duplicates,
      })
      .returning({ id: peopleImportBatches.id })

    if (!batch) {
      throw new ApiError(500, "INTERNAL_ERROR", "Import preview could not be saved.")
    }

    if (results.length > 0) {
      await tx.insert(peopleImportRows).values(
        results.map((r) => ({
          batchId: batch.id,
          schoolId: school.id,
          rowNumber: r.rowNumber,
          originalValues: r.row,
          mappedPayload: r.validation.mapped
            ? ({
                kind: "teacher",
                body: r.validation.mapped.body,
                initialPassword: r.validation.mapped.initialPassword,
                photoUrl: r.validation.mapped.photoUrl,
              } satisfies MappedPayload)
            : null,
          status: r.validation.status,
          issues: r.validation.issues,
          previewLabel: r.validation.mapped?.previewLabel ?? null,
        })),
      )
    }
    return batch.id
  })

  return { batchId, summary }
}

async function getBatchForSchool(schoolId: string, batchId: string, kind: "student" | "teacher") {
  const [batch] = await getDb()
    .select()
    .from(peopleImportBatches)
    .where(and(eq(peopleImportBatches.id, batchId), eq(peopleImportBatches.schoolId, schoolId), eq(peopleImportBatches.kind, kind)))
    .limit(1)
  if (!batch) {
    throw new ApiError(404, "NOT_FOUND", "Import batch was not found.")
  }
  return batch
}

export async function listImportBatchRows(
  schoolId: string,
  batchId: string,
  kind: "student" | "teacher",
  page: number,
  pageSize: number,
) {
  await getBatchForSchool(schoolId, batchId, kind)
  const db = getDb()
  const where = and(eq(peopleImportRows.batchId, batchId), eq(peopleImportRows.schoolId, schoolId))
  const total = Number((await db.select({ total: count() }).from(peopleImportRows).where(where))[0]?.total ?? 0)
  const rows = await db
    .select()
    .from(peopleImportRows)
    .where(where)
    .orderBy(asc(peopleImportRows.rowNumber))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  return {
    rows: rows.map((row) => ({
      rowNumber: row.rowNumber,
      status: row.status,
      previewLabel: row.previewLabel,
      issues: row.issues,
      originalValues: row.originalValues,
      resultEntityId: row.resultEntityId,
      resultError: row.resultError,
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  }
}

export async function getImportBatchStatus(schoolId: string, batchId: string, kind: "student" | "teacher") {
  const batch = await getBatchForSchool(schoolId, batchId, kind)
  return {
    id: batch.id,
    status: batch.status,
    kind: batch.kind,
    totalRows: batch.totalRows,
    validRows: batch.validRows,
    warningRows: batch.warningRows,
    errorRows: batch.errorRows,
    duplicateRows: batch.duplicateRows,
    importedCount: batch.importedCount,
    skippedCount: batch.skippedCount,
    failedCount: batch.failedCount,
    parentsCreatedCount: batch.parentsCreatedCount,
    parentsLinkedCount: batch.parentsLinkedCount,
    portalAccountsCreated: batch.portalAccountsCreated,
    errorMessage: batch.errorMessage,
    completedAt: batch.completedAt?.toISOString() ?? null,
  }
}

export async function confirmStudentImport(
  school: ResolvedSchool,
  adminId: string,
  batchId: string,
  idempotencyKey: string,
  meta: Meta,
) {
  const batch = await getBatchForSchool(school.id, batchId, "student")
  if (batch.status === "processing") {
    throw new ApiError(409, "IMPORT_IN_PROGRESS", "This import is already running.")
  }
  if (batch.status === "completed" && batch.confirmIdempotencyKey === idempotencyKey) {
    return getImportBatchStatus(school.id, batchId, "student")
  }
  if (batch.status !== "previewed") {
    throw new ApiError(400, "VALIDATION_ERROR", "This import can no longer be confirmed.")
  }

  const db = getDb()
  await db
    .update(peopleImportBatches)
    .set({
      status: "processing",
      confirmIdempotencyKey: idempotencyKey,
      updatedAt: new Date(),
    })
    .where(eq(peopleImportBatches.id, batchId))

  void processStudentImportBatch(school, adminId, batchId, meta).catch(async (error) => {
    const message = error instanceof Error ? error.message : "Import failed."
    await getDb()
      .update(peopleImportBatches)
      .set({
        status: "failed",
        errorMessage: message,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(peopleImportBatches.id, batchId))
  })

  return getImportBatchStatus(school.id, batchId, "student")
}

export async function confirmTeacherImport(
  school: ResolvedSchool,
  adminId: string,
  batchId: string,
  idempotencyKey: string,
  meta: Meta,
) {
  const batch = await getBatchForSchool(school.id, batchId, "teacher")
  if (batch.status === "processing") {
    throw new ApiError(409, "IMPORT_IN_PROGRESS", "This import is already running.")
  }
  if (batch.status === "completed" && batch.confirmIdempotencyKey === idempotencyKey) {
    return getImportBatchStatus(school.id, batchId, "teacher")
  }
  if (batch.status !== "previewed") {
    throw new ApiError(400, "VALIDATION_ERROR", "This import can no longer be confirmed.")
  }

  const db = getDb()
  await db
    .update(peopleImportBatches)
    .set({
      status: "processing",
      confirmIdempotencyKey: idempotencyKey,
      updatedAt: new Date(),
    })
    .where(eq(peopleImportBatches.id, batchId))

  void processTeacherImportBatch(school, adminId, batchId, meta).catch(async (error) => {
    const message = error instanceof Error ? error.message : "Import failed."
    await getDb()
      .update(peopleImportBatches)
      .set({
        status: "failed",
        errorMessage: message,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(peopleImportBatches.id, batchId))
  })

  return getImportBatchStatus(school.id, batchId, "teacher")
}

async function processStudentImportBatch(school: ResolvedSchool, adminId: string, batchId: string, meta: Meta) {
  const db = getDb()
  let ctx = await loadStudentImportContext(school.id)
  const rows = await db
    .select()
    .from(peopleImportRows)
    .where(and(eq(peopleImportRows.batchId, batchId), eq(peopleImportRows.schoolId, school.id)))
    .orderBy(asc(peopleImportRows.rowNumber))

  let importedCount = 0
  let skippedCount = 0
  let failedCount = 0
  let parentsCreatedCount = 0
  let parentsLinkedCount = 0
  let portalAccountsCreated = 0

  const fileAdmissionSeen = new Map<string, number>()
  const fileRollSeen = new Map<string, number>()

  for (const row of rows) {
    if (row.status !== "valid" && row.status !== "warning") {
      skippedCount++
      continue
    }

    const original = row.originalValues as Record<string, string>
    const revalidated = validateStudentImportRow(original, row.rowNumber, ctx, fileAdmissionSeen, fileRollSeen)
    if (revalidated.status === "error" || revalidated.status === "duplicate" || !revalidated.mapped) {
      failedCount++
      await db
        .update(peopleImportRows)
        .set({ resultError: revalidated.issues.map((i) => i.message).join("; "), status: "error" })
        .where(eq(peopleImportRows.id, row.id))
      continue
    }

    const payload = revalidated.mapped
    try {
      parentsCreatedCount += revalidated.mapped.parentsToCreate
      parentsLinkedCount += revalidated.mapped.parentsToLink
      for (const g of payload.body.guardians) {
        ctx.existingParentPhones.add(g.phone.trim())
      }
      if (payload.body.enablePortalAccount ?? true) {
        portalAccountsCreated++
      }

      const result = await createStudent(
        school,
        adminId,
        payload.body,
        meta,
        {
          ...(payload.initialPassword ? { initialPassword: payload.initialPassword } : {}),
          ...(payload.photoUrl ? { photoUrl: payload.photoUrl } : {}),
        },
      )
      importedCount++
      if (payload.body.admissionNumber) {
        ctx.existingAdmissionNumbers.add(payload.body.admissionNumber.trim().toLowerCase())
      }
      ctx.existingRollKeys.add(
        `${payload.body.academicYearId}:${payload.body.sectionId}:${payload.body.rollNumber.trim()}`,
      )

      await db
        .update(peopleImportRows)
        .set({
          resultEntityId: result.student.id,
          parentsCreated: revalidated.mapped.parentsToCreate,
          parentsLinked: revalidated.mapped.parentsToLink,
        })
        .where(eq(peopleImportRows.id, row.id))
    } catch (error) {
      failedCount++
      const message = error instanceof ApiError ? error.message : "The student could not be imported."
      await db.update(peopleImportRows).set({ resultError: message }).where(eq(peopleImportRows.id, row.id))
    }
  }

  await db
    .update(peopleImportBatches)
    .set({
      status: "completed",
      importedCount,
      skippedCount,
      failedCount,
      parentsCreatedCount,
      parentsLinkedCount,
      portalAccountsCreated,
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(peopleImportBatches.id, batchId))

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.student_import_completed",
    entityType: "people_import_batch",
    entityId: batchId,
    afterData: { importedCount, skippedCount, failedCount },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
}

async function processTeacherImportBatch(school: ResolvedSchool, adminId: string, batchId: string, meta: Meta) {
  const db = getDb()
  let ctx = await loadTeacherImportContext(school.id)
  const rows = await db
    .select()
    .from(peopleImportRows)
    .where(and(eq(peopleImportRows.batchId, batchId), eq(peopleImportRows.schoolId, school.id)))
    .orderBy(asc(peopleImportRows.rowNumber))

  let importedCount = 0
  let skippedCount = 0
  let failedCount = 0
  let portalAccountsCreated = 0

  const fileEmailSeen = new Map<string, number>()
  const fileEmployeeSeen = new Map<string, number>()

  for (const row of rows) {
    if (row.status !== "valid" && row.status !== "warning") {
      skippedCount++
      continue
    }

    const original = row.originalValues as Record<string, string>
    const revalidated = validateTeacherImportRow(original, row.rowNumber, ctx, fileEmailSeen, fileEmployeeSeen)
    if (revalidated.status === "error" || revalidated.status === "duplicate" || !revalidated.mapped) {
      failedCount++
      await db
        .update(peopleImportRows)
        .set({ resultError: revalidated.issues.map((i) => i.message).join("; "), status: "error" })
        .where(eq(peopleImportRows.id, row.id))
      continue
    }

    const payload = revalidated.mapped
    try {
      if (payload.body.enablePortalAccount ?? true) {
        portalAccountsCreated++
      }

      const result = await createTeacher(
        school,
        adminId,
        payload.body,
        meta,
        {
          initialPassword: payload.initialPassword,
          skipDevCredentialLog: true,
          ...(payload.photoUrl ? { photoUrl: payload.photoUrl } : {}),
        },
      )

      importedCount++
      if (payload.body.employeeId) {
        ctx.employeeIds.add(payload.body.employeeId.trim().toLowerCase())
      }
      ctx.portalUsernames.add(payload.body.workEmail.trim().toLowerCase())

      await db
        .update(peopleImportRows)
        .set({ resultEntityId: result.teacher.id })
        .where(eq(peopleImportRows.id, row.id))
    } catch (error) {
      failedCount++
      const message = error instanceof ApiError ? error.message : "The teacher could not be imported."
      await db.update(peopleImportRows).set({ resultError: message }).where(eq(peopleImportRows.id, row.id))
    }
  }

  await db
    .update(peopleImportBatches)
    .set({
      status: "completed",
      importedCount,
      skippedCount,
      failedCount,
      portalAccountsCreated,
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(peopleImportBatches.id, batchId))

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.teacher_import_completed",
    entityType: "people_import_batch",
    entityId: batchId,
    afterData: { importedCount, skippedCount, failedCount },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
}

export async function buildImportErrorReportCsv(schoolId: string, batchId: string, kind: "student" | "teacher") {
  await getBatchForSchool(schoolId, batchId, kind)
  const rows = await getDb()
    .select()
    .from(peopleImportRows)
    .where(
      and(
        eq(peopleImportRows.batchId, batchId),
        eq(peopleImportRows.schoolId, schoolId),
      ),
    )
    .orderBy(asc(peopleImportRows.rowNumber))

  const header = ["row_number", "status", "preview_label", "errors"]
  const data = rows
    .filter((r) => r.status === "error" || r.status === "duplicate" || r.resultError)
  const lines = [
    header,
    ...data.map((r) => [
      String(r.rowNumber),
      r.status,
      r.previewLabel ?? "",
      r.resultError ?? (Array.isArray(r.issues) ? (r.issues as Array<{ message: string }>).map((i) => i.message).join("; ") : ""),
    ]),
  ]
  return csvWithBom(lines)
}