import { and, asc, eq, inArray } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import {
  feeHeads,
  feeStructureInstallments,
  feeStructureItems,
  studentEnrollments,
  studentFeeAssignmentItems,
  studentFeeAssignments,
  studentFeeConcessions,
  studentFeeInstallmentObligations,
  students,
} from "../../../db/schema"
import { sumPaise } from "../../../lib/money"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { assertSectionScope, getFeeAssignment, getFeeStructure } from "./fee.context"
import { appendLedgerEntry } from "./fee-ledger"
import type {
  feeAssignmentCreateSchema,
  feeAssignmentListQuerySchema,
  feeAssignmentPreviewSchema,
  feeConcessionCreateSchema,
} from "./fee.schemas"
import { parseAmountToPaise } from "./fee.schemas"

type AssignmentPreview = z.infer<typeof feeAssignmentPreviewSchema>
type AssignmentCreate = z.infer<typeof feeAssignmentCreateSchema>
type AssignmentListQuery = z.infer<typeof feeAssignmentListQuerySchema>
type ConcessionCreate = z.infer<typeof feeConcessionCreateSchema>

async function resolveEnrollments(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
  enrollmentIds?: string[],
  allEnrolled?: boolean,
) {
  const filters = [
    eq(studentEnrollments.schoolId, schoolId),
    eq(studentEnrollments.academicYearId, academicYearId),
    eq(studentEnrollments.gradeId, gradeId),
    eq(studentEnrollments.sectionId, sectionId),
    eq(studentEnrollments.status, "active"),
  ]
  if (enrollmentIds?.length) {
    filters.push(inArray(studentEnrollments.id, enrollmentIds))
  }
  const rows = await getDb()
    .select({ enrollment: studentEnrollments, student: students })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(and(...filters))
  if (!allEnrolled && enrollmentIds && rows.length !== enrollmentIds.length) {
    throw new ApiError(404, "NOT_FOUND", "One or more enrollments were not found in this section.")
  }
  return rows
}

async function loadStructureSnapshot(schoolId: string, structureId: string) {
  const items = await getDb()
    .select({
      item: feeStructureItems,
      head: feeHeads,
    })
    .from(feeStructureItems)
    .innerJoin(feeHeads, eq(feeHeads.id, feeStructureItems.feeHeadId))
    .where(and(eq(feeStructureItems.schoolId, schoolId), eq(feeStructureItems.structureId, structureId)))
    .orderBy(asc(feeStructureItems.displayOrder))
  const installments = await getDb()
    .select()
    .from(feeStructureInstallments)
    .where(
      and(
        eq(feeStructureInstallments.schoolId, schoolId),
        eq(feeStructureInstallments.structureId, structureId),
      ),
    )
    .orderBy(asc(feeStructureInstallments.sequence))
  return { items, installments }
}

function computeAssignedTotal(
  items: Array<{ amountPaise: number; mandatory: boolean; optedIn: boolean }>,
) {
  return sumPaise(items.filter((i) => i.mandatory || i.optedIn).map((i) => i.amountPaise))
}

export async function previewFeeAssignments(school: ResolvedSchool, body: AssignmentPreview) {
  await assertSectionScope(school.id, body.academicYearId, body.gradeId, body.sectionId)
  const structure = await getFeeStructure(school, body.structureId)
  if (
    structure.academicYearId !== body.academicYearId ||
    structure.gradeId !== body.gradeId ||
    structure.sectionId !== body.sectionId
  ) {
    throw new ApiError(400, "SCOPE_MISMATCH", "The fee structure does not belong to this class and section.")
  }
  const enrollments = await resolveEnrollments(
    school.id,
    body.academicYearId,
    body.gradeId,
    body.sectionId,
    body.studentEnrollmentIds,
    body.allEnrolled,
  )
  const { items, installments } = await loadStructureSnapshot(school.id, structure.id)
  const assignedTotal = sumPaise(
    items.filter((i) => i.item.mandatory).map((i) => i.item.amountPaise),
  )
  return {
    structure: { id: structure.id, name: structure.name, version: structure.version, paymentMode: structure.paymentMode },
    items: items.map(({ item, head }) => ({
      feeHeadId: head.id,
      code: head.code,
      name: head.name,
      amountPaise: item.amountPaise,
      mandatory: item.mandatory,
    })),
    installments: installments.map((i) => ({
      sequence: i.sequence,
      name: i.name,
      amountPaise: i.amountPaise,
      dueDate: i.dueDate,
    })),
  assignedTotalPaise: assignedTotal,
    enrollmentCount: enrollments.length,
  }
}

export async function assignFees(
  school: ResolvedSchool,
  actorId: string,
  body: AssignmentCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertSectionScope(school.id, body.academicYearId, body.gradeId, body.sectionId)
  const structure = await getFeeStructure(school, body.structureId)
  const enrollments = await resolveEnrollments(
    school.id,
    body.academicYearId,
    body.gradeId,
    body.sectionId,
    body.studentEnrollmentIds,
  )
  const { items, installments } = await loadStructureSnapshot(school.id, structure.id)
  const db = getDb()
  const created: string[] = []

  await db.transaction(async (tx) => {
    for (const { enrollment, student } of enrollments) {
      const [existing] = await tx
        .select({ id: studentFeeAssignments.id })
        .from(studentFeeAssignments)
        .where(
          and(
            eq(studentFeeAssignments.schoolId, school.id),
            eq(studentFeeAssignments.studentEnrollmentId, enrollment.id),
            eq(studentFeeAssignments.status, "active"),
          ),
        )
        .limit(1)
      if (existing) {
        throw new ApiError(
          409,
          "ALREADY_ASSIGNED",
          `Student enrollment ${enrollment.id} already has an active fee assignment.`,
        )
      }

      const assignmentItems = items.map(({ item, head }) => {
        const override = body.itemOverrides?.[item.id]
        const optedIn = override?.optedIn ?? item.mandatory
        return {
          schoolId: school.id,
          feeHeadId: head.id,
          feeHeadCode: head.code,
          feeHeadName: head.name,
          amountPaise: item.amountPaise,
          mandatory: item.mandatory,
          recurrence: item.recurrence,
          optedIn: item.mandatory ? true : optedIn,
          displayOrder: item.displayOrder,
        }
      })
      const assignedTotal = computeAssignedTotal(assignmentItems)
      const payableTotal = assignedTotal

      const [assignment] = await tx
        .insert(studentFeeAssignments)
        .values({
          schoolId: school.id,
          studentId: student.id,
          studentEnrollmentId: enrollment.id,
          academicYearId: body.academicYearId,
          gradeId: body.gradeId,
          sectionId: body.sectionId,
          structureId: structure.id,
          structureVersion: structure.version,
          structureName: structure.name,
          paymentMode: structure.paymentMode,
          assignedTotalPaise: assignedTotal,
          concessionTotalPaise: 0,
          payableTotalPaise: payableTotal,
          paidTotalPaise: 0,
          assignedByAdminId: actorId,
        })
        .returning()
      if (!assignment) {
        throw new ApiError(500, "INTERNAL_ERROR", "Fee assignment could not be created.")
      }
      created.push(assignment.id)

      await tx.insert(studentFeeAssignmentItems).values(
        assignmentItems.map((row) => ({
          ...row,
          assignmentId: assignment.id,
        })),
      )

      if (structure.paymentMode === "installments") {
        for (const inst of installments) {
          await tx.insert(studentFeeInstallmentObligations).values({
            schoolId: school.id,
            assignmentId: assignment.id,
            name: inst.name,
            sequence: inst.sequence,
            dueDate: inst.dueDate,
            amountPaise: inst.amountPaise,
            paidPaise: 0,
            status: "unpaid",
          })
        }
      }

      await appendLedgerEntry(tx, {
        schoolId: school.id,
        studentId: student.id,
        assignmentId: assignment.id,
        eventType: "assignment",
        amountPaise: payableTotal,
        description: `Fee assigned: ${structure.name}`,
        referenceType: "student_fee_assignment",
        referenceId: assignment.id,
        recordedByAdminId: actorId,
      })
    }
  })

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.assigned",
    entityType: "student_fee_assignment",
    afterData: { count: created.length, structureId: structure.id },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { assignmentIds: created, count: created.length }
}

export async function listStudentFeeAssignments(school: ResolvedSchool, query: AssignmentListQuery) {
  const filters = [eq(studentFeeAssignments.schoolId, school.id), eq(studentFeeAssignments.status, "active")]
  if (query.academicYearId) {
    filters.push(eq(studentFeeAssignments.academicYearId, query.academicYearId))
  }
  if (query.gradeId) {
    filters.push(eq(studentFeeAssignments.gradeId, query.gradeId))
  }
  if (query.sectionId) {
    filters.push(eq(studentFeeAssignments.sectionId, query.sectionId))
  }
  if (query.studentId) {
    filters.push(eq(studentFeeAssignments.studentId, query.studentId))
  }
  const offset = (query.page - 1) * query.pageSize
  const rows = await getDb()
    .select({
      assignment: studentFeeAssignments,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      studentNumber: students.studentNumber,
      rollNumber: studentEnrollments.rollNumber,
    })
    .from(studentFeeAssignments)
    .innerJoin(students, eq(students.id, studentFeeAssignments.studentId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentFeeAssignments.studentEnrollmentId))
    .where(and(...filters))
    .orderBy(asc(students.displayName))
    .limit(query.pageSize)
    .offset(offset)
  return {
    assignments: rows.map(({ assignment, studentFirstName, studentLastName, studentNumber, rollNumber }) => ({
      id: assignment.id,
      studentId: assignment.studentId,
      studentName: `${studentFirstName} ${studentLastName}`.trim(),
      studentNumber,
      rollNumber,
      academicYearId: assignment.academicYearId,
      gradeId: assignment.gradeId,
      sectionId: assignment.sectionId,
      structureId: assignment.structureId,
      structureName: assignment.structureName,
      structureVersion: assignment.structureVersion,
      assignedTotalPaise: assignment.assignedTotalPaise,
      payableTotalPaise: assignment.payableTotalPaise,
      paidTotalPaise: assignment.paidTotalPaise,
      assignedAt: assignment.assignedAt.toISOString(),
    })),
    page: query.page,
    pageSize: query.pageSize,
  }
}

export async function getAssignmentDetail(school: ResolvedSchool, assignmentId: string) {
  const assignment = await getFeeAssignment(school, assignmentId)
  const items = await getDb()
    .select()
    .from(studentFeeAssignmentItems)
    .where(
      and(
        eq(studentFeeAssignmentItems.schoolId, school.id),
        eq(studentFeeAssignmentItems.assignmentId, assignmentId),
      ),
    )
    .orderBy(asc(studentFeeAssignmentItems.displayOrder))
  const installments = await getDb()
    .select()
    .from(studentFeeInstallmentObligations)
    .where(
      and(
        eq(studentFeeInstallmentObligations.schoolId, school.id),
        eq(studentFeeInstallmentObligations.assignmentId, assignmentId),
      ),
    )
    .orderBy(asc(studentFeeInstallmentObligations.sequence))
  const concessions = await getDb()
    .select()
    .from(studentFeeConcessions)
    .where(
      and(eq(studentFeeConcessions.schoolId, school.id), eq(studentFeeConcessions.assignmentId, assignmentId)),
    )
  return {
    assignment: {
      id: assignment.id,
      studentId: assignment.studentId,
      studentEnrollmentId: assignment.studentEnrollmentId,
      structureId: assignment.structureId,
      structureVersion: assignment.structureVersion,
      structureName: assignment.structureName,
      paymentMode: assignment.paymentMode,
      assignedTotalPaise: assignment.assignedTotalPaise,
      concessionTotalPaise: assignment.concessionTotalPaise,
      payableTotalPaise: assignment.payableTotalPaise,
      paidTotalPaise: assignment.paidTotalPaise,
      balancePaise: assignment.payableTotalPaise - assignment.paidTotalPaise,
      status: assignment.status,
      assignedAt: assignment.assignedAt.toISOString(),
    },
    items,
    installments,
    concessions,
  }
}

export async function createConcession(
  school: ResolvedSchool,
  actorId: string,
  assignmentId: string,
  body: ConcessionCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const assignment = await getFeeAssignment(school, assignmentId)
  if (assignment.status !== "active") {
    throw new ApiError(400, "INVALID_STATE", "Concessions can only be applied to active assignments.")
  }
  let concessionPaise = 0
  if (body.concessionType === "waiver") {
    concessionPaise = assignment.payableTotalPaise - assignment.concessionTotalPaise
  } else if (body.concessionType === "fixed") {
    if (body.amountRupees === undefined) {
      throw new ApiError(400, "VALIDATION_ERROR", "Fixed concessions require an amount.")
    }
    concessionPaise = parseAmountToPaise(body.amountRupees)
  } else if (body.concessionType === "percentage") {
    if (!body.percentage) {
      throw new ApiError(400, "VALIDATION_ERROR", "Percentage concessions require a percentage.")
    }
    const base = body.assignmentItemId
      ? (
          await getDb()
            .select()
            .from(studentFeeAssignmentItems)
            .where(
              and(
                eq(studentFeeAssignmentItems.schoolId, school.id),
                eq(studentFeeAssignmentItems.id, body.assignmentItemId),
                eq(studentFeeAssignmentItems.assignmentId, assignmentId),
              ),
            )
            .limit(1)
        )[0]?.amountPaise ?? assignment.assignedTotalPaise
      : assignment.assignedTotalPaise
    concessionPaise = Math.round((base * body.percentage) / 100)
  }
  if (concessionPaise <= 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Concession amount must be positive.")
  }
  const newConcessionTotal = assignment.concessionTotalPaise + concessionPaise
  const newPayable = Math.max(0, assignment.assignedTotalPaise - newConcessionTotal)
  const db = getDb()
  const [row] = await db
    .insert(studentFeeConcessions)
    .values({
      schoolId: school.id,
      assignmentId,
      assignmentItemId: body.assignmentItemId ?? null,
      concessionType: body.concessionType,
      amountPaise:
        body.concessionType === "waiver" || body.concessionType === "percentage"
          ? concessionPaise
          : parseAmountToPaise(body.amountRupees ?? 0),
      percentage: body.percentage ?? null,
      reason: body.reason.trim(),
      approvedByAdminId: actorId,
      createdByAdminId: actorId,
    })
    .returning()
  await db
    .update(studentFeeAssignments)
    .set({
      concessionTotalPaise: newConcessionTotal,
      payableTotalPaise: newPayable,
      updatedAt: new Date(),
    })
    .where(and(eq(studentFeeAssignments.schoolId, school.id), eq(studentFeeAssignments.id, assignmentId)))

  await appendLedgerEntry(db, {
    schoolId: school.id,
    studentId: assignment.studentId,
    assignmentId,
    eventType: "concession",
    amountPaise: -concessionPaise,
    description: body.reason.trim(),
    referenceType: "student_fee_concession",
    referenceId: row?.id ?? null,
    recordedByAdminId: actorId,
  })

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.concession_created",
    entityType: "student_fee_concession",
    entityId: row?.id,
    afterData: { assignmentId, concessionPaise },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getAssignmentDetail(school, assignmentId)
}