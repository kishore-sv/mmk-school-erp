import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm"

import { getDb, type Database } from "../../../db"
import {
  academicYears,
  grades,
  schoolAdminAccounts,
  sections,
  studentEnrollments,
  studentPromotionBatches,
  studentPromotionItems,
  students,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { defaultPromotionDecision, suggestNextGradeId } from "./promotion.progression"
import type {
  PromotionBatchCreate,
  PromotionBulkPatch,
  PromotionHistoryQuery,
  PromotionItemPatch,
  PromotionSectionPrepare,
  PromotionSectionScope,
  PromotionStudentsQuery,
} from "./promotion.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

const DEFAULT_SECTION_CAPACITY = 60

type Decision = "pending" | "promoted" | "retained" | "completed" | "leaving_school"

function destinationGradeForDecision(decision: Decision, sourceGradeId: string, nextGradeId: string | null) {
  if (decision === "promoted") {
    return nextGradeId
  }
  if (decision === "retained") {
    return sourceGradeId
  }
  return null
}

async function assertAcademicYears(schoolId: string, sourceId: string, destId: string) {
  if (sourceId === destId) {
    throw new ApiError(400, "VALIDATION_ERROR", "Source and destination academic years must differ.")
  }
  const db = getDb()
  const [source, dest] = await Promise.all([
    db
      .select()
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, sourceId)))
      .limit(1)
      .then((r) => r[0]),
    db
      .select()
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, destId)))
      .limit(1)
      .then((r) => r[0]),
  ])
  if (!source) {
    throw new ApiError(404, "NOT_FOUND", "The source academic year was not found.")
  }
  if (!dest) {
    throw new ApiError(404, "NOT_FOUND", "The destination academic year was not found.")
  }
  if (dest.status === "archived" || dest.status === "completed") {
    throw new ApiError(400, "VALIDATION_ERROR", "Cannot promote into an archived or completed academic year.")
  }
  if (source.status === "archived") {
    throw new ApiError(400, "VALIDATION_ERROR", "Cannot promote from an archived academic year.")
  }
  return { source, dest }
}

async function loadGrades(schoolId: string) {
  return getDb()
    .select()
    .from(grades)
    .where(eq(grades.schoolId, schoolId))
    .orderBy(asc(grades.displayOrder), asc(grades.name))
}

async function studentAlreadyInDestYear(schoolId: string, studentId: string, destYearId: string) {
  const [row] = await getDb()
    .select({ id: studentEnrollments.id })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.studentId, studentId),
        eq(studentEnrollments.academicYearId, destYearId),
      ),
    )
    .limit(1)
  return row?.id ?? null
}

async function sectionOccupancy(
  schoolId: string,
  academicYearId: string,
  sectionId: string,
  excludeStudentIds: string[] = [],
) {
  const db = getDb()
  const rows = await db
    .select({ n: count() })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.sectionId, sectionId),
        eq(studentEnrollments.status, "active"),
        excludeStudentIds.length ? ne(studentEnrollments.studentId, excludeStudentIds[0]!) : undefined,
      ),
    )
  let total = Number(rows[0]?.n ?? 0)
  if (excludeStudentIds.length > 1) {
    const filtered = await db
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
    total = filtered.filter((r) => !excludeStudentIds.includes(r.studentId)).length
  }
  return total
}

async function validateItem(
  schoolId: string,
  destYearId: string,
  item: typeof studentPromotionItems.$inferSelect,
  sourceGradeId: string,
  batchRolls: Map<string, string>,
) {
  const errors: string[] = []
  const decision = item.decision
  if (decision === "pending") {
    return { ready: false, errors }
  }
  if (decision === "completed" || decision === "leaving_school") {
    return { ready: true, errors }
  }
  if (!item.destinationGradeId) {
    errors.push("Destination class is required.")
  }
  if (!item.destinationSectionId) {
    errors.push("Destination section is required.")
  }
  if (!item.destinationRollNumber?.trim()) {
    errors.push("Roll number is required.")
  }
  const db = getDb()
  if (item.destinationSectionId && item.destinationGradeId) {
    const [section] = await db
      .select()
      .from(sections)
      .where(
        and(
          eq(sections.schoolId, schoolId),
          eq(sections.id, item.destinationSectionId),
          eq(sections.academicYearId, destYearId),
          eq(sections.gradeId, item.destinationGradeId),
        ),
      )
      .limit(1)
    if (!section) {
      errors.push("Destination section does not match the class and academic year.")
    } else if (section.status !== "active") {
      errors.push("Destination section is not active.")
    } else {
      const capacity = section.studentCapacity ?? DEFAULT_SECTION_CAPACITY
      const occupied = await sectionOccupancy(schoolId, destYearId, section.id, [item.studentId])
      const batchKey = `${item.destinationSectionId}:${item.destinationRollNumber}`
      for (const [key, studentId] of batchRolls) {
        if (key === batchKey && studentId !== item.studentId) {
          errors.push("Duplicate roll number in this promotion batch.")
        }
      }
      if (occupied >= capacity) {
        errors.push(`Section capacity (${capacity}) would be exceeded.`)
      }
    }
  }
  if (item.destinationRollNumber && item.destinationSectionId) {
    const [conflict] = await db
      .select({ studentId: studentEnrollments.studentId })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.schoolId, schoolId),
          eq(studentEnrollments.academicYearId, destYearId),
          eq(studentEnrollments.sectionId, item.destinationSectionId),
          eq(studentEnrollments.rollNumber, item.destinationRollNumber),
          eq(studentEnrollments.status, "active"),
          ne(studentEnrollments.studentId, item.studentId),
        ),
      )
      .limit(1)
    if (conflict) {
      errors.push("Roll number is already taken in the destination section.")
    }
  }
  if (decision === "promoted" && item.destinationGradeId) {
    const next = suggestNextGradeId(sourceGradeId, await loadGrades(schoolId))
    if (!next && item.destinationGradeId !== sourceGradeId) {
      // allowed override
    }
  }
  return { ready: errors.length === 0, errors }
}

async function recomputeBatchCounts(batchId: string, schoolId: string) {
  const db = getDb()
  const items = await db
    .select()
    .from(studentPromotionItems)
    .where(and(eq(studentPromotionItems.batchId, batchId), eq(studentPromotionItems.schoolId, schoolId)))

  const batch = await getBatch(schoolId, batchId)
  const gradeRows = await loadGrades(schoolId)
  const sourceEnrollments = new Map(
    (
      await db
        .select({ id: studentEnrollments.id, gradeId: studentEnrollments.gradeId })
        .from(studentEnrollments)
        .where(
          inArray(
            studentEnrollments.id,
            items.map((i) => i.sourceEnrollmentId),
          ),
        )
    ).map((r) => [r.id, r.gradeId]),
  )

  const batchRolls = new Map<string, string>()
  for (const item of items) {
    if (item.destinationSectionId && item.destinationRollNumber) {
      batchRolls.set(`${item.destinationSectionId}:${item.destinationRollNumber}`, item.studentId)
    }
  }

  let countPromoted = 0
  let countRetained = 0
  let countCompleted = 0
  let countLeaving = 0
  let countPending = 0

  for (const item of items) {
    if (item.itemStatus === "skipped" || item.itemStatus === "completed") {
      continue
    }
    const sourceGradeId = sourceEnrollments.get(item.sourceEnrollmentId) ?? ""
    const { ready, errors } = await validateItem(
      schoolId,
      batch.destinationAcademicYearId,
      item,
      sourceGradeId,
      batchRolls,
    )
    const nextStatus = ready ? "ready" : "pending"
    if (nextStatus !== item.itemStatus || JSON.stringify(errors) !== JSON.stringify(item.validationErrors)) {
      await db
        .update(studentPromotionItems)
        .set({
          itemStatus: nextStatus,
          validationErrors: errors.length ? errors : null,
          updatedAt: new Date(),
        })
        .where(eq(studentPromotionItems.id, item.id))
    }
    if (item.decision === "promoted") countPromoted += 1
    else if (item.decision === "retained") countRetained += 1
    else if (item.decision === "completed") countCompleted += 1
    else if (item.decision === "leaving_school") countLeaving += 1
    else countPending += 1
  }

  await db
    .update(studentPromotionBatches)
    .set({
      totalStudents: items.length,
      countPromoted,
      countRetained,
      countCompleted,
      countLeaving,
      countPending,
      updatedAt: new Date(),
    })
    .where(eq(studentPromotionBatches.id, batchId))
}

async function getBatch(schoolId: string, batchId: string) {
  const [batch] = await getDb()
    .select()
    .from(studentPromotionBatches)
    .where(and(eq(studentPromotionBatches.schoolId, schoolId), eq(studentPromotionBatches.id, batchId)))
    .limit(1)
  if (!batch) {
    throw new ApiError(404, "NOT_FOUND", "The promotion batch was not found.")
  }
  return batch
}

function batchPublic(
  row: typeof studentPromotionBatches.$inferSelect,
  extras?: { sourceYearName?: string; destYearName?: string; executedByName?: string | null },
) {
  return {
    id: row.id,
    sourceAcademicYearId: row.sourceAcademicYearId,
    destinationAcademicYearId: row.destinationAcademicYearId,
    status: row.status,
    executedAt: row.executedAt?.toISOString() ?? null,
    executedByAdminId: row.executedByAdminId,
    failureMessage: row.failureMessage,
    totalStudents: row.totalStudents,
    countPromoted: row.countPromoted,
    countRetained: row.countRetained,
    countCompleted: row.countCompleted,
    countLeaving: row.countLeaving,
    countPending: row.countPending,
    sourceYearName: extras?.sourceYearName ?? null,
    destinationYearName: extras?.destYearName ?? null,
    executedByName: extras?.executedByName ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function ensurePromotionBatch(school: ResolvedSchool, adminId: string, body: PromotionBatchCreate, meta: Meta) {
  const { source, dest } = await assertAcademicYears(school.id, body.sourceAcademicYearId, body.destinationAcademicYearId)
  const db = getDb()
  const [existing] = await db
    .select()
    .from(studentPromotionBatches)
    .where(
      and(
        eq(studentPromotionBatches.schoolId, school.id),
        eq(studentPromotionBatches.sourceAcademicYearId, source.id),
        eq(studentPromotionBatches.destinationAcademicYearId, dest.id),
        eq(studentPromotionBatches.status, "preparing"),
      ),
    )
    .limit(1)
  if (existing) {
    await recomputeBatchCounts(existing.id, school.id)
    return { batch: batchPublic(existing, { sourceYearName: source.name, destYearName: dest.name }) }
  }

  const gradeRows = await loadGrades(school.id)
  const sourceEnrollments = await db
    .select({
      enrollment: studentEnrollments,
      student: students,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.academicYearId, source.id),
        eq(studentEnrollments.status, "active"),
        eq(students.status, "active"),
      ),
    )

  const batch = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(studentPromotionBatches)
      .values({
        schoolId: school.id,
        sourceAcademicYearId: source.id,
        destinationAcademicYearId: dest.id,
        status: "preparing",
        totalStudents: sourceEnrollments.length,
      })
      .returning()

    if (sourceEnrollments.length > 0) {
      const items = []
      for (const row of sourceEnrollments) {
        const destEnrollmentId = await studentAlreadyInDestYear(school.id, row.student.id, dest.id)
        const nextGradeId = suggestNextGradeId(row.enrollment.gradeId, gradeRows)
        if (destEnrollmentId) {
          items.push({
            schoolId: school.id,
            batchId: created!.id,
            studentId: row.student.id,
            sourceEnrollmentId: row.enrollment.id,
            decision: "pending" as const,
            itemStatus: "skipped" as const,
            validationErrors: ["Student already has a placement in the destination year."],
          })
          continue
        }
        const decision = defaultPromotionDecision(row.enrollment.gradeId, gradeRows)
        const destGradeId = destinationGradeForDecision(decision, row.enrollment.gradeId, nextGradeId)
        items.push({
          schoolId: school.id,
          batchId: created!.id,
          studentId: row.student.id,
          sourceEnrollmentId: row.enrollment.id,
          decision,
          destinationGradeId: destGradeId,
          itemStatus: decision === "pending" ? ("pending" as const) : ("pending" as const),
        })
      }
      if (items.length > 0) {
        await tx.insert(studentPromotionItems).values(items)
      }
    }

    await insertSchoolAudit(tx as unknown as Database, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "student_promotion.batch_created",
      entityType: "student_promotion_batch",
      entityId: created!.id,
      afterData: { sourceYearId: source.id, destYearId: dest.id },
      ...meta,
    })

    return created!
  })

  await recomputeBatchCounts(batch.id, school.id)
  const refreshed = await getBatch(school.id, batch.id)
  return { batch: batchPublic(refreshed, { sourceYearName: source.name, destYearName: dest.name }) }
}

export async function getPromotionOverview(school: ResolvedSchool, batchId: string) {
  const batch = await getBatch(school.id, batchId)
  const db = getDb()
  const [sourceYear, destYear] = await Promise.all([
    db.select({ name: academicYears.name }).from(academicYears).where(eq(academicYears.id, batch.sourceAcademicYearId)).then((r) => r[0]),
    db.select({ name: academicYears.name }).from(academicYears).where(eq(academicYears.id, batch.destinationAcademicYearId)).then((r) => r[0]),
  ])
  const readyCount = await db
    .select({ n: count() })
    .from(studentPromotionItems)
    .where(
      and(
        eq(studentPromotionItems.batchId, batchId),
        eq(studentPromotionItems.schoolId, school.id),
        eq(studentPromotionItems.itemStatus, "ready"),
      ),
    )
  const completedCount = await db
    .select({ n: count() })
    .from(studentPromotionItems)
    .where(
      and(
        eq(studentPromotionItems.batchId, batchId),
        eq(studentPromotionItems.schoolId, school.id),
        eq(studentPromotionItems.itemStatus, "completed"),
      ),
    )
  return {
    batch: batchPublic(batch, { sourceYearName: sourceYear?.name, destYearName: destYear?.name }),
    overview: {
      totalStudents: batch.totalStudents,
      suggestedForPromotion: batch.countPromoted + batch.countRetained,
      retained: batch.countRetained,
      pendingDecision: batch.countPending,
      completedPromotion: Number(completedCount[0]?.n ?? 0),
      readyToExecute: Number(readyCount[0]?.n ?? 0),
    },
  }
}

export async function listPromotionStudents(school: ResolvedSchool, batchId: string, query: PromotionStudentsQuery) {
  const batch = await getBatch(school.id, batchId)
  const db = getDb()
  const filters = [eq(studentPromotionItems.batchId, batchId), eq(studentPromotionItems.schoolId, school.id)]

  if (query.decision) {
    filters.push(eq(studentPromotionItems.decision, query.decision))
  }
  if (query.destinationGradeId) {
    filters.push(eq(studentPromotionItems.destinationGradeId, query.destinationGradeId))
  }
  if (query.destinationSectionId) {
    filters.push(eq(studentPromotionItems.destinationSectionId, query.destinationSectionId))
  }
  if (query.itemStatus) {
    filters.push(eq(studentPromotionItems.itemStatus, query.itemStatus))
  }
  if (query.q) {
    const pattern = `%${query.q}%`
    filters.push(
      or(
        ilike(students.displayName, pattern),
        ilike(students.studentNumber, pattern),
        ilike(studentEnrollments.rollNumber, pattern),
      )!,
    )
  }
  if (query.sourceGradeId) {
    filters.push(eq(studentEnrollments.gradeId, query.sourceGradeId))
  }
  if (query.sourceSectionId) {
    filters.push(eq(studentEnrollments.sectionId, query.sourceSectionId))
  }

  const sortMap = {
    name: students.displayName,
    source_grade: grades.name,
    source_section: sections.name,
    roll_number: studentEnrollments.rollNumber,
    decision: studentPromotionItems.decision,
    destination_grade: studentPromotionItems.destinationGradeId,
    destination_section: studentPromotionItems.destinationSectionId,
  } as const
  const sortColumn = sortMap[query.sort] ?? students.displayName
  const order = query.sortDir === "desc" ? desc(sortColumn) : asc(sortColumn)

  const totalRows = await db
    .select({ total: count() })
    .from(studentPromotionItems)
    .innerJoin(students, eq(students.id, studentPromotionItems.studentId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentPromotionItems.sourceEnrollmentId))
    .leftJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(...filters))
  const total = Number(totalRows[0]?.total ?? 0)

  const offset = (query.page - 1) * query.pageSize
  const rows = await db
    .select({
      item: studentPromotionItems,
      student: students,
      enrollment: studentEnrollments,
      sourceGradeName: grades.name,
      sourceSectionName: sections.name,
    })
    .from(studentPromotionItems)
    .innerJoin(students, eq(students.id, studentPromotionItems.studentId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentPromotionItems.sourceEnrollmentId))
    .leftJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(...filters))
    .orderBy(order)
    .limit(query.pageSize)
    .offset(offset)

  const destGradeIds = [...new Set(rows.map((r) => r.item.destinationGradeId).filter(Boolean) as string[])]
  const destSectionIds = [...new Set(rows.map((r) => r.item.destinationSectionId).filter(Boolean) as string[])]
  const destGrades =
    destGradeIds.length > 0
      ? await db.select().from(grades).where(inArray(grades.id, destGradeIds))
      : []
  const destSections =
    destSectionIds.length > 0
      ? await db.select().from(sections).where(inArray(sections.id, destSectionIds))
      : []
  const destGradeMap = new Map(destGrades.map((g) => [g.id, g.name]))
  const destSectionMap = new Map(destSections.map((s) => [s.id, s.name]))

  const studentsOut = await Promise.all(
    rows.map(async (row) => ({
      id: row.student.id,
      studentNumber: row.student.studentNumber,
      displayName: row.student.displayName,
      photoUrl: await assetUrl(row.student.photoObjectKey),
      sourceGradeId: row.enrollment.gradeId,
      sourceGradeName: row.sourceGradeName,
      sourceSectionId: row.enrollment.sectionId,
      sourceSectionName: row.sourceSectionName,
      sourceRollNumber: row.enrollment.rollNumber,
      resultStatus: null as string | null,
      promotionItemId: row.item.id,
      decision: row.item.decision,
      destinationGradeId: row.item.destinationGradeId,
      destinationGradeName: row.item.destinationGradeId ? destGradeMap.get(row.item.destinationGradeId) ?? null : null,
      destinationSectionId: row.item.destinationSectionId,
      destinationSectionName: row.item.destinationSectionId
        ? destSectionMap.get(row.item.destinationSectionId) ?? null
        : null,
      destinationRollNumber: row.item.destinationRollNumber,
      reason: row.item.reason,
      itemStatus: row.item.itemStatus,
      validationErrors: (row.item.validationErrors as string[] | null) ?? [],
    })),
  )

  return {
    students: studentsOut,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
    batchId: batch.id,
    sourceAcademicYearId: batch.sourceAcademicYearId,
    destinationAcademicYearId: batch.destinationAcademicYearId,
  }
}

async function applyItemPatch(
  schoolId: string,
  batch: typeof studentPromotionBatches.$inferSelect,
  item: typeof studentPromotionItems.$inferSelect,
  body: PromotionItemPatch,
  gradeRows: Awaited<ReturnType<typeof loadGrades>>,
) {
  const [sourceEnrollment] = await getDb()
    .select()
    .from(studentEnrollments)
    .where(eq(studentEnrollments.id, item.sourceEnrollmentId))
    .limit(1)
  if (!sourceEnrollment) {
    throw new ApiError(404, "NOT_FOUND", "Source enrollment not found.")
  }

  if (body.clear) {
    const nextGrade = suggestNextGradeId(sourceEnrollment.gradeId, gradeRows)
    const decision = defaultPromotionDecision(sourceEnrollment.gradeId, gradeRows)
    return {
      decision: decision === "completed" ? decision : ("pending" as const),
      destinationGradeId: destinationGradeForDecision(decision, sourceEnrollment.gradeId, nextGrade),
      destinationSectionId: null,
      destinationRollNumber: null,
      reason: null,
    }
  }

  const decision = body.decision ?? item.decision
  const nextGrade = suggestNextGradeId(sourceEnrollment.gradeId, gradeRows)
  let destinationGradeId = item.destinationGradeId
  if (body.destinationGradeId !== undefined) {
    destinationGradeId = body.destinationGradeId
  } else if (body.decision) {
    destinationGradeId = destinationGradeForDecision(decision, sourceEnrollment.gradeId, nextGrade)
  }

  let destinationSectionId = item.destinationSectionId
  if (body.destinationSectionId !== undefined) {
    destinationSectionId = body.destinationSectionId
  } else if (body.decision && (decision === "completed" || decision === "leaving_school" || decision === "pending")) {
    destinationSectionId = null
  }

  let destinationRollNumber = item.destinationRollNumber
  if (body.destinationRollNumber !== undefined) {
    destinationRollNumber = body.destinationRollNumber
  } else if (body.decision && decision !== "promoted" && decision !== "retained") {
    destinationRollNumber = null
  }

  const reason = body.reason !== undefined ? body.reason : item.reason

  return {
    decision,
    destinationGradeId: decision === "completed" || decision === "leaving_school" ? null : destinationGradeId,
    destinationSectionId: decision === "completed" || decision === "leaving_school" ? null : destinationSectionId,
    destinationRollNumber: decision === "completed" || decision === "leaving_school" ? null : destinationRollNumber,
    reason,
  }
}

export async function patchPromotionItem(
  school: ResolvedSchool,
  adminId: string,
  batchId: string,
  studentId: string,
  body: PromotionItemPatch,
  meta: Meta,
) {
  const batch = await getBatch(school.id, batchId)
  if (batch.status !== "preparing") {
    throw new ApiError(400, "INVALID_STATE_TRANSITION", "This promotion batch can no longer be edited.")
  }
  const db = getDb()
  const [item] = await db
    .select()
    .from(studentPromotionItems)
    .where(
      and(
        eq(studentPromotionItems.batchId, batchId),
        eq(studentPromotionItems.schoolId, school.id),
        eq(studentPromotionItems.studentId, studentId),
      ),
    )
    .limit(1)
  if (!item) {
    throw new ApiError(404, "NOT_FOUND", "The student is not in this promotion batch.")
  }
  if (item.itemStatus === "skipped") {
    throw new ApiError(400, "VALIDATION_ERROR", "This student already has a destination placement.")
  }

  const gradeRows = await loadGrades(school.id)
  const patch = await applyItemPatch(school.id, batch, item, body, gradeRows)

  await db
    .update(studentPromotionItems)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(studentPromotionItems.id, item.id))

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "student_promotion.item_updated",
    entityType: "student_promotion_item",
    entityId: item.id,
    afterData: patch,
    ...meta,
  })

  await recomputeBatchCounts(batchId, school.id)
  return { ok: true }
}

export async function bulkPatchPromotionItems(
  school: ResolvedSchool,
  adminId: string,
  batchId: string,
  body: PromotionBulkPatch,
  meta: Meta,
) {
  const batch = await getBatch(school.id, batchId)
  if (batch.status !== "preparing") {
    throw new ApiError(400, "INVALID_STATE_TRANSITION", "This promotion batch can no longer be edited.")
  }
  const db = getDb()
  const items = await db
    .select()
    .from(studentPromotionItems)
    .where(
      and(
        eq(studentPromotionItems.batchId, batchId),
        eq(studentPromotionItems.schoolId, school.id),
        inArray(studentPromotionItems.studentId, body.studentIds),
      ),
    )
  if (items.length !== body.studentIds.length) {
    throw new ApiError(400, "VALIDATION_ERROR", "One or more selected students are not in this batch.")
  }

  if (body.destinationGradeId && body.decision !== "retained") {
    const sourceGrades = new Set(
      (
        await db
          .select({ gradeId: studentEnrollments.gradeId })
          .from(studentEnrollments)
          .where(
            inArray(
              studentEnrollments.id,
              items.map((i) => i.sourceEnrollmentId),
            ),
          )
      ).map((r) => r.gradeId),
    )
    if (body.decision === "promoted" || !body.decision) {
      for (const gradeId of sourceGrades) {
        const expected = suggestNextGradeId(gradeId, await loadGrades(school.id))
        if (expected && body.destinationGradeId !== expected && body.decision === "promoted") {
          // allow override only when explicitly setting class for mixed selection
        }
      }
    }
  }

  const gradeRows = await loadGrades(school.id)
  for (const item of items) {
    if (item.itemStatus === "skipped") {
      continue
    }
    const patch = await applyItemPatch(school.id, batch, item, body, gradeRows)
    await db
      .update(studentPromotionItems)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(studentPromotionItems.id, item.id))
  }

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "student_promotion.bulk_updated",
    entityType: "student_promotion_batch",
    entityId: batchId,
    afterData: { studentCount: body.studentIds.length, patch: body },
    ...meta,
  })

  await recomputeBatchCounts(batchId, school.id)
  return { updated: items.filter((i) => i.itemStatus !== "skipped").length }
}

export async function suggestSectionAllocation(school: ResolvedSchool, batchId: string, gradeId?: string) {
  const batch = await getBatch(school.id, batchId)
  if (batch.status !== "preparing") {
    throw new ApiError(400, "INVALID_STATE_TRANSITION", "This promotion batch can no longer be edited.")
  }
  const db = getDb()
  const filters = [
    eq(studentPromotionItems.batchId, batchId),
    eq(studentPromotionItems.schoolId, school.id),
    inArray(studentPromotionItems.decision, ["promoted", "retained"]),
    ne(studentPromotionItems.itemStatus, "skipped"),
  ]
  const items = await db.select().from(studentPromotionItems).where(and(...filters))

  const byGrade = new Map<string, typeof items>()
  for (const item of items) {
    if (!item.destinationGradeId) {
      continue
    }
    if (gradeId && item.destinationGradeId !== gradeId) {
      continue
    }
    const list = byGrade.get(item.destinationGradeId) ?? []
    list.push(item)
    byGrade.set(item.destinationGradeId, list)
  }

  const assignments: Array<{ studentId: string; destinationSectionId: string }> = []

  for (const [destGradeId, gradeItems] of byGrade) {
    const destSections = await db
      .select()
      .from(sections)
      .where(
        and(
          eq(sections.schoolId, school.id),
          eq(sections.academicYearId, batch.destinationAcademicYearId),
          eq(sections.gradeId, destGradeId),
          eq(sections.status, "active"),
        ),
      )
      .orderBy(asc(sections.name))

    if (destSections.length === 0) {
      continue
    }

    const sectionLoads = await Promise.all(
      destSections.map(async (section) => ({
        section,
        occupied: await sectionOccupancy(school.id, batch.destinationAcademicYearId, section.id),
      })),
    )

    const sorted = [...gradeItems].sort((a, b) => a.studentId.localeCompare(b.studentId))
    for (const item of sorted) {
      sectionLoads.sort((a, b) => {
        const capA = a.section.studentCapacity ?? DEFAULT_SECTION_CAPACITY
        const capB = b.section.studentCapacity ?? DEFAULT_SECTION_CAPACITY
        const remA = capA - a.occupied
        const remB = capB - b.occupied
        if (remA !== remB) {
          return remB - remA
        }
        return a.section.name.localeCompare(b.section.name)
      })
      const pick = sectionLoads[0]
      if (!pick) {
        break
      }
      const capacity = pick.section.studentCapacity ?? DEFAULT_SECTION_CAPACITY
      if (pick.occupied >= capacity) {
        continue
      }
      assignments.push({ studentId: item.studentId, destinationSectionId: pick.section.id })
      pick.occupied += 1
      await db
        .update(studentPromotionItems)
        .set({ destinationSectionId: pick.section.id, updatedAt: new Date() })
        .where(eq(studentPromotionItems.id, item.id))
    }
  }

  await recomputeBatchCounts(batchId, school.id)
  return { assignments }
}

async function itemsInSourceSection(schoolId: string, batchId: string, sourceGradeId: string, sourceSectionId: string) {
  return getDb()
    .select({
      item: studentPromotionItems,
      enrollment: studentEnrollments,
      student: students,
    })
    .from(studentPromotionItems)
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentPromotionItems.sourceEnrollmentId))
    .innerJoin(students, eq(students.id, studentPromotionItems.studentId))
    .where(
      and(
        eq(studentPromotionItems.batchId, batchId),
        eq(studentPromotionItems.schoolId, schoolId),
        eq(studentEnrollments.gradeId, sourceGradeId),
        eq(studentEnrollments.sectionId, sourceSectionId),
        ne(studentPromotionItems.itemStatus, "skipped"),
      ),
    )
}

export async function prepareSectionPromotion(
  school: ResolvedSchool,
  adminId: string,
  batchId: string,
  body: PromotionSectionPrepare,
  meta: Meta,
) {
  const batch = await getBatch(school.id, batchId)
  if (batch.status !== "preparing") {
    throw new ApiError(400, "INVALID_STATE_TRANSITION", "This promotion batch can no longer be edited.")
  }
  const gradeRows = await loadGrades(school.id)
  const expectedNext = suggestNextGradeId(body.sourceGradeId, gradeRows)
  const destinationGradeId = body.destinationGradeId ?? expectedNext
  if (!destinationGradeId) {
    throw new ApiError(400, "VALIDATION_ERROR", "No next class is defined after the selected source class.")
  }
  if (body.destinationGradeId && body.destinationGradeId !== expectedNext && expectedNext) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Destination class should be the next class in the school progression.",
    )
  }

  const db = getDb()
  const [destSection] = await db
    .select()
    .from(sections)
    .where(
      and(
        eq(sections.schoolId, school.id),
        eq(sections.id, body.destinationSectionId),
        eq(sections.academicYearId, batch.destinationAcademicYearId),
        eq(sections.gradeId, destinationGradeId),
        eq(sections.status, "active"),
      ),
    )
    .limit(1)
  if (!destSection) {
    throw new ApiError(400, "VALIDATION_ERROR", "Destination section does not match the destination year and class.")
  }

  const rows = await itemsInSourceSection(school.id, batchId, body.sourceGradeId, body.sourceSectionId)
  if (rows.length === 0) {
    throw new ApiError(404, "NOT_FOUND", "No students in this section are eligible for promotion in the open batch.")
  }

  const sorted = [...rows].sort((a, b) => {
    const rollA = Number.parseInt(a.enrollment.rollNumber, 10)
    const rollB = Number.parseInt(b.enrollment.rollNumber, 10)
    if (Number.isFinite(rollA) && Number.isFinite(rollB) && rollA !== rollB) {
      return rollA - rollB
    }
    return a.student.displayName.localeCompare(b.student.displayName)
  })

  const reserved = new Set(
    (
      await db
        .select({ rollNumber: studentEnrollments.rollNumber })
        .from(studentEnrollments)
        .where(
          and(
            eq(studentEnrollments.schoolId, school.id),
            eq(studentEnrollments.academicYearId, batch.destinationAcademicYearId),
            eq(studentEnrollments.sectionId, destSection.id),
            eq(studentEnrollments.status, "active"),
          ),
        )
    ).map((r) => r.rollNumber),
  )

  let prepared = 0
  for (const row of sorted) {
    if (row.item.itemStatus === "completed") {
      continue
    }
    if (row.enrollment.gradeId !== body.sourceGradeId) {
      throw new ApiError(400, "VALIDATION_ERROR", "All students in a section must belong to the selected source class.")
    }
    const roll = await nextRollInSection(school.id, batch.destinationAcademicYearId, destSection.id, reserved)
    await db
      .update(studentPromotionItems)
      .set({
        decision: "promoted",
        destinationGradeId,
        destinationSectionId: destSection.id,
        destinationRollNumber: roll,
        updatedAt: new Date(),
      })
      .where(eq(studentPromotionItems.id, row.item.id))
    prepared += 1
  }

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "student_promotion.section_prepared",
    entityType: "student_promotion_batch",
    entityId: batchId,
    afterData: {
      sourceGradeId: body.sourceGradeId,
      sourceSectionId: body.sourceSectionId,
      destinationGradeId,
      destinationSectionId: destSection.id,
      prepared,
    },
    ...meta,
  })

  await recomputeBatchCounts(batchId, school.id)
  const destGrade = gradeRows.find((g) => g.id === destinationGradeId)
  return {
    prepared,
    destinationGradeId,
    destinationGradeName: destGrade?.name ?? null,
    destinationSectionId: destSection.id,
    destinationSectionName: destSection.name,
  }
}

async function nextRollInSection(schoolId: string, academicYearId: string, sectionId: string, reserved: Set<string>) {
  const rows = await getDb()
    .select({ rollNumber: studentEnrollments.rollNumber })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.sectionId, sectionId),
        eq(studentEnrollments.status, "active"),
      ),
    )
  const numeric = rows
    .map((r) => Number.parseInt(r.rollNumber, 10))
    .filter((n) => Number.isFinite(n))
  let candidate = numeric.length > 0 ? Math.max(...numeric) + 1 : 1
  while (reserved.has(String(candidate).padStart(2, "0")) || reserved.has(String(candidate))) {
    candidate += 1
  }
  const roll = String(candidate).padStart(2, "0")
  reserved.add(roll)
  return roll
}

export async function suggestRollNumbers(school: ResolvedSchool, batchId: string) {
  const batch = await getBatch(school.id, batchId)
  if (batch.status !== "preparing") {
    throw new ApiError(400, "INVALID_STATE_TRANSITION", "This promotion batch can no longer be edited.")
  }
  const db = getDb()
  const items = await db
    .select()
    .from(studentPromotionItems)
    .where(
      and(
        eq(studentPromotionItems.batchId, batchId),
        eq(studentPromotionItems.schoolId, school.id),
        inArray(studentPromotionItems.decision, ["promoted", "retained"]),
        ne(studentPromotionItems.itemStatus, "skipped"),
      ),
    )

  const reservedBySection = new Map<string, Set<string>>()
  const suggestions: Array<{ studentId: string; rollNumber: string }> = []

  for (const item of items) {
    if (!item.destinationSectionId || item.destinationRollNumber) {
      continue
    }
    const key = item.destinationSectionId
    if (!reservedBySection.has(key)) {
      const existing = await db
        .select({ rollNumber: studentEnrollments.rollNumber })
        .from(studentEnrollments)
        .where(
          and(
            eq(studentEnrollments.schoolId, school.id),
            eq(studentEnrollments.academicYearId, batch.destinationAcademicYearId),
            eq(studentEnrollments.sectionId, key),
          ),
        )
      reservedBySection.set(key, new Set(existing.map((r) => r.rollNumber)))
    }
    const reserved = reservedBySection.get(key)!
    const roll = await nextRollInSection(school.id, batch.destinationAcademicYearId, key, reserved)
    await db
      .update(studentPromotionItems)
      .set({ destinationRollNumber: roll, updatedAt: new Date() })
      .where(eq(studentPromotionItems.id, item.id))
    suggestions.push({ studentId: item.studentId, rollNumber: roll })
  }

  await recomputeBatchCounts(batchId, school.id)
  return { suggestions }
}

function studentInSectionScope(
  enrollment: typeof studentEnrollments.$inferSelect,
  scope?: PromotionSectionScope,
) {
  if (!scope) {
    return true
  }
  return enrollment.gradeId === scope.sourceGradeId && enrollment.sectionId === scope.sourceSectionId
}

export async function previewPromotion(school: ResolvedSchool, batchId: string, scope?: PromotionSectionScope) {
  const batch = await getBatch(school.id, batchId)
  const db = getDb()
  const [sourceYear, destYear] = await Promise.all([
    db.select().from(academicYears).where(eq(academicYears.id, batch.sourceAcademicYearId)).then((r) => r[0]),
    db.select().from(academicYears).where(eq(academicYears.id, batch.destinationAcademicYearId)).then((r) => r[0]),
  ])

  const rows = await db
    .select({
      item: studentPromotionItems,
      student: students,
      enrollment: studentEnrollments,
      sourceGrade: grades.name,
      sourceSection: sections.name,
    })
    .from(studentPromotionItems)
    .innerJoin(students, eq(students.id, studentPromotionItems.studentId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentPromotionItems.sourceEnrollmentId))
    .leftJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentPromotionItems.batchId, batchId), eq(studentPromotionItems.schoolId, school.id)))
    .orderBy(asc(students.displayName))

  const destGradeIds = [...new Set(rows.map((r) => r.item.destinationGradeId).filter(Boolean) as string[])]
  const destSectionIds = [...new Set(rows.map((r) => r.item.destinationSectionId).filter(Boolean) as string[])]
  const destGrades =
    destGradeIds.length > 0 ? await db.select().from(grades).where(inArray(grades.id, destGradeIds)) : []
  const destSections =
    destSectionIds.length > 0 ? await db.select().from(sections).where(inArray(sections.id, destSectionIds)) : []

  const errors: Array<{ studentId: string; displayName: string; errors: string[] }> = []
  let pending = 0
  let ready = 0
  const summary = { promoted: 0, retained: 0, completed: 0, leaving: 0, pending: 0, errors: 0, skipped: 0 }

  const scopedRows = scope ? rows.filter((row) => studentInSectionScope(row.enrollment, scope)) : rows

  const lines = scopedRows.map((row) => {
    const validation = (row.item.validationErrors as string[] | null) ?? []
    if (row.item.decision === "pending") {
      pending += 1
      summary.pending += 1
    } else if (row.item.itemStatus === "ready") {
      ready += 1
    } else if (row.item.itemStatus === "skipped") {
      summary.skipped += 1
    }
    if (validation.length) {
      errors.push({ studentId: row.student.id, displayName: row.student.displayName, errors: validation })
      summary.errors += 1
    }
    if (row.item.decision === "promoted") summary.promoted += 1
    if (row.item.decision === "retained") summary.retained += 1
    if (row.item.decision === "completed") summary.completed += 1
    if (row.item.decision === "leaving_school") summary.leaving += 1

    const destGrade = row.item.destinationGradeId
      ? destGrades.find((g) => g.id === row.item.destinationGradeId)?.name ?? null
      : null
    const destSection = row.item.destinationSectionId
      ? destSections.find((s) => s.id === row.item.destinationSectionId)?.name ?? null
      : null

    return {
      studentId: row.student.id,
      displayName: row.student.displayName,
      studentNumber: row.student.studentNumber,
      previousYear: sourceYear?.name ?? "",
      previousClassSection: `${row.sourceGrade ?? ""} · ${row.sourceSection ?? ""}`,
      newYear: destYear?.name ?? "",
      newClassSection:
        row.item.decision === "completed"
          ? "Completed"
          : row.item.decision === "leaving_school"
            ? "Leaving school"
            : destGrade && destSection
              ? `${destGrade} · ${destSection}`
              : "-",
      newRollNumber: row.item.destinationRollNumber,
      decision: row.item.decision,
      itemStatus: row.item.itemStatus,
      validationErrors: validation,
    }
  })

  const canExecute = errors.length === 0 && pending === 0 && batch.status === "preparing"

  return {
    summary,
    canExecute,
    readyCount: ready,
    students: lines,
    errors,
    scope: scope ?? null,
  }
}

export async function executePromotion(
  school: ResolvedSchool,
  adminId: string,
  batchId: string,
  idempotencyKey: string,
  meta: Meta,
  scope?: PromotionSectionScope,
) {
  if (!idempotencyKey.trim()) {
    throw new ApiError(400, "VALIDATION_ERROR", "An idempotency key is required.")
  }
  const batch = await getBatch(school.id, batchId)
  if (batch.status === "completed") {
    if (batch.executeIdempotencyKey === idempotencyKey) {
      return { batch: batchPublic(batch), alreadyExecuted: true }
    }
    throw new ApiError(409, "CONFLICT", "This promotion batch was already executed.")
  }
  if (batch.status !== "preparing") {
    throw new ApiError(400, "INVALID_STATE_TRANSITION", "This promotion batch cannot be executed.")
  }

  const preview = await previewPromotion(school, batchId, scope)
  if (!preview.canExecute) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      scope
        ? "Resolve validation errors for this section before promoting."
        : "Resolve validation errors and pending decisions before executing.",
    )
  }

  const db = getDb()
  try {
    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(studentPromotionBatches)
        .where(and(eq(studentPromotionBatches.id, batchId), eq(studentPromotionBatches.schoolId, school.id)))
        .limit(1)
      if (!locked || locked.status !== "preparing") {
        throw new ApiError(409, "CONFLICT", "This promotion batch is no longer available for execution.")
      }

      const items = await tx
        .select()
        .from(studentPromotionItems)
        .where(and(eq(studentPromotionItems.batchId, batchId), eq(studentPromotionItems.schoolId, school.id)))

      for (const item of items) {
        if (item.itemStatus === "skipped" || item.itemStatus === "completed") {
          continue
        }

        const [sourceEnrollment] = await tx
          .select()
          .from(studentEnrollments)
          .where(eq(studentEnrollments.id, item.sourceEnrollmentId))
          .limit(1)
        if (!sourceEnrollment) {
          throw new ApiError(404, "NOT_FOUND", "Source enrollment missing.")
        }

        if (scope && !studentInSectionScope(sourceEnrollment, scope)) {
          continue
        }

        if (item.decision === "pending") {
          throw new ApiError(
            400,
            "VALIDATION_ERROR",
            scope ? "Pending decisions remain in the selected section." : "Pending decisions remain in this batch.",
          )
        }

        const existingDest = await studentAlreadyInDestYear(school.id, item.studentId, batch.destinationAcademicYearId)
        if (existingDest) {
          await tx
            .update(studentPromotionItems)
            .set({ itemStatus: "skipped", updatedAt: new Date() })
            .where(eq(studentPromotionItems.id, item.id))
          continue
        }

        if (item.decision === "promoted" || item.decision === "retained") {
          const [created] = await tx
            .insert(studentEnrollments)
            .values({
              schoolId: school.id,
              studentId: item.studentId,
              academicYearId: batch.destinationAcademicYearId,
              gradeId: item.destinationGradeId!,
              sectionId: item.destinationSectionId!,
              rollNumber: item.destinationRollNumber!,
              status: "active",
              previousEnrollmentId: sourceEnrollment.id,
            })
            .returning()

          const outcome = item.decision === "promoted" ? "promoted" : "retained"
          await tx
            .update(studentEnrollments)
            .set({ yearEndOutcome: outcome, updatedAt: new Date() })
            .where(eq(studentEnrollments.id, sourceEnrollment.id))

          await tx
            .update(studentPromotionItems)
            .set({
              itemStatus: "completed",
              destinationEnrollmentId: created!.id,
              updatedAt: new Date(),
            })
            .where(eq(studentPromotionItems.id, item.id))
        } else if (item.decision === "completed") {
          await tx
            .update(studentEnrollments)
            .set({ status: "completed", yearEndOutcome: "completed", updatedAt: new Date() })
            .where(eq(studentEnrollments.id, sourceEnrollment.id))
          await tx
            .update(studentPromotionItems)
            .set({ itemStatus: "completed", updatedAt: new Date() })
            .where(eq(studentPromotionItems.id, item.id))
        } else if (item.decision === "leaving_school") {
          await tx
            .update(studentEnrollments)
            .set({ status: "withdrawn", yearEndOutcome: "withdrawn", updatedAt: new Date() })
            .where(eq(studentEnrollments.id, sourceEnrollment.id))
          await tx
            .update(students)
            .set({ status: "inactive", updatedAt: new Date() })
            .where(eq(students.id, item.studentId))
          await tx
            .update(studentPromotionItems)
            .set({ itemStatus: "completed", updatedAt: new Date() })
            .where(eq(studentPromotionItems.id, item.id))
        }
      }

      const remaining = await tx
        .select({ id: studentPromotionItems.id })
        .from(studentPromotionItems)
        .where(
          and(
            eq(studentPromotionItems.batchId, batchId),
            eq(studentPromotionItems.schoolId, school.id),
            ne(studentPromotionItems.itemStatus, "completed"),
            ne(studentPromotionItems.itemStatus, "skipped"),
          ),
        )

      const batchUpdate: Partial<typeof studentPromotionBatches.$inferInsert> = {
        updatedAt: new Date(),
      }
      if (remaining.length === 0) {
        batchUpdate.status = "completed"
        batchUpdate.executeIdempotencyKey = idempotencyKey
        batchUpdate.executedByAdminId = adminId
        batchUpdate.executedAt = new Date()
      }

      await tx.update(studentPromotionBatches).set(batchUpdate).where(eq(studentPromotionBatches.id, batchId))

      await insertSchoolAudit(tx as unknown as Database, {
        schoolId: school.id,
        actorAdminId: adminId,
        action: scope ? "student_promotion.section_executed" : "student_promotion.executed",
        entityType: "student_promotion_batch",
        entityId: batchId,
        afterData: { ...preview.summary, scope: scope ?? null, remaining: remaining.length },
        ...meta,
      })
    })
  } catch (error) {
    if (!(error instanceof ApiError)) {
      await db
        .update(studentPromotionBatches)
        .set({
          status: "failed",
          failureMessage: error instanceof Error ? error.message : "Execution failed",
          updatedAt: new Date(),
        })
        .where(and(eq(studentPromotionBatches.id, batchId), eq(studentPromotionBatches.status, "preparing")))
      await insertSchoolAudit(db, {
        schoolId: school.id,
        actorAdminId: adminId,
        action: "student_promotion.execution_failed",
        entityType: "student_promotion_batch",
        entityId: batchId,
        afterData: { message: error instanceof Error ? error.message : "Execution failed" },
        ...meta,
      })
    }
    throw error
  }

  const completed = await getBatch(school.id, batchId)
  return { batch: batchPublic(completed), alreadyExecuted: false }
}

export async function listPromotionHistory(school: ResolvedSchool, query: PromotionHistoryQuery) {
  const db = getDb()
  const filters = [
    eq(studentPromotionBatches.schoolId, school.id),
    inArray(studentPromotionBatches.status, ["completed", "failed"]),
  ]
  const historyTotalRows = await db
    .select({ total: count() })
    .from(studentPromotionBatches)
    .where(and(...filters))
  const historyTotal = Number(historyTotalRows[0]?.total ?? 0)

  const offset = (query.page - 1) * query.pageSize
  const rows = await db
    .select()
    .from(studentPromotionBatches)
    .where(and(...filters))
    .orderBy(desc(studentPromotionBatches.executedAt), desc(studentPromotionBatches.createdAt))
    .limit(query.pageSize)
    .offset(offset)

  const yearIds = [...new Set(rows.flatMap((r) => [r.sourceAcademicYearId, r.destinationAcademicYearId]))]
  const adminIds = rows.map((r) => r.executedByAdminId).filter(Boolean) as string[]
  const years =
    yearIds.length > 0 ? await db.select().from(academicYears).where(inArray(academicYears.id, yearIds)) : []
  const admins =
    adminIds.length > 0
      ? await db
          .select({ id: schoolAdminAccounts.id, name: schoolAdminAccounts.fullName })
          .from(schoolAdminAccounts)
          .where(inArray(schoolAdminAccounts.id, adminIds))
      : []
  const yearMap = new Map(years.map((y) => [y.id, y.name]))
  const adminMap = new Map(admins.map((a) => [a.id, a.name]))

  return {
    batches: rows.map((row) =>
      batchPublic(row, {
        sourceYearName: yearMap.get(row.sourceAcademicYearId),
        destYearName: yearMap.get(row.destinationAcademicYearId),
        executedByName: row.executedByAdminId ? adminMap.get(row.executedByAdminId) ?? null : null,
      }),
    ),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total: historyTotal,
      totalPages: Math.max(1, Math.ceil(historyTotal / query.pageSize)),
    },
  }
}

export async function getPromotionBatchDetail(school: ResolvedSchool, batchId: string) {
  const batch = await getBatch(school.id, batchId)
  const db = getDb()
  const [sourceYear, destYear] = await Promise.all([
    db.select({ name: academicYears.name }).from(academicYears).where(eq(academicYears.id, batch.sourceAcademicYearId)).then((r) => r[0]),
    db.select({ name: academicYears.name }).from(academicYears).where(eq(academicYears.id, batch.destinationAcademicYearId)).then((r) => r[0]),
  ])
  let executedByName: string | null = null
  if (batch.executedByAdminId) {
    const [admin] = await db
      .select({ name: schoolAdminAccounts.fullName })
      .from(schoolAdminAccounts)
      .where(eq(schoolAdminAccounts.id, batch.executedByAdminId))
      .limit(1)
    executedByName = admin?.name ?? null
  }

  const items = await db
    .select({
      item: studentPromotionItems,
      student: students,
      enrollment: studentEnrollments,
      sourceGrade: grades.name,
      sourceSection: sections.name,
    })
    .from(studentPromotionItems)
    .innerJoin(students, eq(students.id, studentPromotionItems.studentId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentPromotionItems.sourceEnrollmentId))
    .leftJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentPromotionItems.batchId, batchId), eq(studentPromotionItems.schoolId, school.id)))
    .orderBy(asc(students.displayName))

  return {
    batch: batchPublic(batch, {
      sourceYearName: sourceYear?.name,
      destYearName: destYear?.name,
      executedByName,
    }),
    items: items.map((row) => ({
      studentId: row.student.id,
      displayName: row.student.displayName,
      studentNumber: row.student.studentNumber,
      sourceGradeName: row.sourceGrade,
      sourceSectionName: row.sourceSection,
      sourceRollNumber: row.enrollment.rollNumber,
      decision: row.item.decision,
      destinationRollNumber: row.item.destinationRollNumber,
      itemStatus: row.item.itemStatus,
      reason: row.item.reason,
    })),
  }
}

export async function getSectionAllocationStats(
  school: ResolvedSchool,
  batchId: string,
  gradeId: string,
  academicYearId: string,
) {
  const sectionsList = await getDb()
    .select()
    .from(sections)
    .where(
      and(
        eq(sections.schoolId, school.id),
        eq(sections.academicYearId, academicYearId),
        eq(sections.gradeId, gradeId),
        eq(sections.status, "active"),
      ),
    )
    .orderBy(asc(sections.name))

  const batch = await getBatch(school.id, batchId)
  const pendingInBatch = await getDb()
    .select({ sectionId: studentPromotionItems.destinationSectionId })
    .from(studentPromotionItems)
    .where(
      and(
        eq(studentPromotionItems.batchId, batchId),
        eq(studentPromotionItems.schoolId, school.id),
        inArray(studentPromotionItems.decision, ["promoted", "retained"]),
      ),
    )

  const batchCounts = new Map<string, number>()
  for (const row of pendingInBatch) {
    if (row.sectionId) {
      batchCounts.set(row.sectionId, (batchCounts.get(row.sectionId) ?? 0) + 1)
    }
  }

  return Promise.all(
    sectionsList.map(async (section) => {
      const occupied = await sectionOccupancy(school.id, batch.destinationAcademicYearId, section.id)
      const capacity = section.studentCapacity ?? DEFAULT_SECTION_CAPACITY
      const incoming = batchCounts.get(section.id) ?? 0
      return {
        sectionId: section.id,
        name: section.name,
        code: section.code,
        capacity,
        currentOccupancy: occupied,
        incomingFromBatch: incoming,
        remaining: Math.max(0, capacity - occupied - incoming),
      }
    }),
  )
}