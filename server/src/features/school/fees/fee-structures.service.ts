import { and, asc, desc, eq, inArray, max } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import {
  feeStructureInstallments,
  feeStructureItems,
  feeStructures,
  studentFeeAssignments,
} from "../../../db/schema"
import { sumPaise } from "../../../lib/money"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { assertSectionScope, getFeeHead, getFeeStructure } from "./fee.context"
import { parseAmountToPaise } from "./fee.schemas"
import type {
  feeStructureCopySchema,
  feeStructureCreateSchema,
  feeStructureUpdateSchema,
} from "./fee.schemas"

type StructureCreate = z.infer<typeof feeStructureCreateSchema>
type StructureUpdate = z.infer<typeof feeStructureUpdateSchema>
type StructureCopy = z.infer<typeof feeStructureCopySchema>

type StructureRow = typeof feeStructures.$inferSelect

function structurePublic(row: StructureRow) {
  return {
    id: row.id,
    academicYearId: row.academicYearId,
    gradeId: row.gradeId,
    sectionId: row.sectionId,
    name: row.name,
    description: row.description,
    effectiveDate: row.effectiveDate,
    paymentMode: row.paymentMode,
    version: row.version,
    status: row.status,
    lateFeePolicy: row.lateFeePolicy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function validateInstallments(
  paymentMode: "one_time" | "installments",
  itemsTotal: number,
  installments: StructureCreate["installments"],
) {
  if (paymentMode === "installments") {
    if (!installments || installments.length === 0) {
      throw new ApiError(400, "VALIDATION_ERROR", "Installment schedules are required for installment mode.")
    }
    const installmentTotal = sumPaise(installments.map((i) => parseAmountToPaise(i.amountRupees)))
    if (installmentTotal !== itemsTotal) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Installment amounts must equal the total of fee structure items.",
      )
    }
  }
}

async function insertStructureBundle(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  schoolId: string,
  structureId: string,
  body: Pick<StructureCreate, "items" | "installments">,
  paymentMode: "one_time" | "installments",
) {
  for (const [index, item] of body.items.entries()) {
    await getFeeHead(schoolId, item.feeHeadId)
    await tx.insert(feeStructureItems).values({
      schoolId,
      structureId,
      feeHeadId: item.feeHeadId,
      amountPaise: parseAmountToPaise(item.amountRupees),
      mandatory: item.mandatory ?? true,
      recurrence: item.recurrence ?? "recurring",
      description: item.description?.trim() || null,
      displayOrder: item.displayOrder ?? index,
    })
  }
  if (paymentMode === "installments" && body.installments) {
    for (const inst of body.installments) {
      await tx.insert(feeStructureInstallments).values({
        schoolId,
        structureId,
        name: inst.name.trim(),
        amountPaise: parseAmountToPaise(inst.amountRupees),
        dueDate: inst.dueDate,
        sequence: inst.sequence,
        description: inst.description?.trim() || null,
      })
    }
  }
}

export async function listFeeStructures(
  school: ResolvedSchool,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  await assertSectionScope(school.id, academicYearId, gradeId, sectionId)
  const rows = await getDb()
    .select()
    .from(feeStructures)
    .where(
      and(
        eq(feeStructures.schoolId, school.id),
        eq(feeStructures.academicYearId, academicYearId),
        eq(feeStructures.gradeId, gradeId),
        eq(feeStructures.sectionId, sectionId),
        eq(feeStructures.status, "active"),
      ),
    )
    .orderBy(desc(feeStructures.version))
  return { structures: rows.map(structurePublic) }
}

export async function getFeeStructureDetail(school: ResolvedSchool, structureId: string) {
  const structure = await getFeeStructure(school, structureId)
  const items = await getDb()
    .select()
    .from(feeStructureItems)
    .where(
      and(eq(feeStructureItems.schoolId, school.id), eq(feeStructureItems.structureId, structureId)),
    )
    .orderBy(asc(feeStructureItems.displayOrder))
  const installments = await getDb()
    .select()
    .from(feeStructureInstallments)
    .where(
      and(
        eq(feeStructureInstallments.schoolId, school.id),
        eq(feeStructureInstallments.structureId, structureId),
      ),
    )
    .orderBy(asc(feeStructureInstallments.sequence))
  return {
    structure: structurePublic(structure),
    items: items.map((row) => ({
      id: row.id,
      feeHeadId: row.feeHeadId,
      amountPaise: row.amountPaise,
      mandatory: row.mandatory,
      recurrence: row.recurrence,
      description: row.description,
      displayOrder: row.displayOrder,
    })),
    installments: installments.map((row) => ({
      id: row.id,
      name: row.name,
      amountPaise: row.amountPaise,
      dueDate: row.dueDate,
      sequence: row.sequence,
      description: row.description,
    })),
  }
}

export async function createFeeStructure(
  school: ResolvedSchool,
  actorId: string,
  body: StructureCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertSectionScope(school.id, body.academicYearId, body.gradeId, body.sectionId)
  const paymentMode = body.paymentMode ?? "one_time"
  const itemsTotal = sumPaise(body.items.map((i) => parseAmountToPaise(i.amountRupees)))
  validateInstallments(paymentMode, itemsTotal, body.installments)
  const db = getDb()
  const [row] = await db
    .insert(feeStructures)
    .values({
      schoolId: school.id,
      academicYearId: body.academicYearId,
      gradeId: body.gradeId,
      sectionId: body.sectionId,
      name: body.name.trim(),
      description: body.description?.trim() || null,
      effectiveDate: body.effectiveDate ?? null,
      paymentMode,
      version: 1,
      status: body.status ?? "active",
      lateFeePolicy: body.lateFeePolicy ?? null,
    })
    .returning()
  if (!row) {
    throw new ApiError(500, "INTERNAL_ERROR", "The fee structure could not be created.")
  }
  await db.transaction(async (tx) => {
    await insertStructureBundle(tx, school.id, row.id, body, paymentMode)
  })
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.structure_created",
    entityType: "fee_structure",
    entityId: row.id,
    afterData: structurePublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getFeeStructureDetail(school, row.id)
}

async function nextStructureVersion(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  const [result] = await getDb()
    .select({ maxVersion: max(feeStructures.version) })
    .from(feeStructures)
    .where(
      and(
        eq(feeStructures.schoolId, schoolId),
        eq(feeStructures.academicYearId, academicYearId),
        eq(feeStructures.gradeId, gradeId),
        eq(feeStructures.sectionId, sectionId),
      ),
    )
  return (result?.maxVersion ?? 0) + 1
}

export async function updateFeeStructure(
  school: ResolvedSchool,
  actorId: string,
  structureId: string,
  body: StructureUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getFeeStructure(school, structureId)
  const [assignment] = await getDb()
    .select({ id: studentFeeAssignments.id })
    .from(studentFeeAssignments)
    .where(
      and(
        eq(studentFeeAssignments.schoolId, school.id),
        eq(studentFeeAssignments.structureId, structureId),
        eq(studentFeeAssignments.status, "active"),
      ),
    )
    .limit(1)

  const db = getDb()
  const paymentMode = body.paymentMode ?? current.paymentMode
  const items = body.items ?? null
  const installments = body.installments ?? null
  if (items) {
    const itemsTotal = sumPaise(items.map((i) => parseAmountToPaise(i.amountRupees)))
    validateInstallments(paymentMode, itemsTotal, installments ?? undefined)
  }

  if (assignment && (items || installments || body.paymentMode)) {
    const version = await nextStructureVersion(
      school.id,
      current.academicYearId,
      current.gradeId,
      current.sectionId,
    )
    const [newRow] = await db
      .insert(feeStructures)
      .values({
        schoolId: school.id,
        academicYearId: current.academicYearId,
        gradeId: current.gradeId,
        sectionId: current.sectionId,
        name: body.name?.trim() ?? current.name,
        description: body.description !== undefined ? body.description?.trim() || null : current.description,
        effectiveDate: body.effectiveDate !== undefined ? body.effectiveDate : current.effectiveDate,
        paymentMode,
        version,
        status: body.status ?? "active",
        lateFeePolicy: body.lateFeePolicy !== undefined ? body.lateFeePolicy : current.lateFeePolicy,
      })
      .returning()
    if (!newRow || !items) {
      throw new ApiError(400, "VALIDATION_ERROR", "Provide items when creating a new fee structure version.")
    }
    await db.transaction(async (tx) => {
      await insertStructureBundle(tx, school.id, newRow.id, { items, installments: installments ?? undefined }, paymentMode)
      await tx
        .update(feeStructures)
        .set({ status: "inactive", updatedAt: new Date() })
        .where(eq(feeStructures.id, structureId))
    })
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "fees.structure_versioned",
      entityType: "fee_structure",
      entityId: newRow.id,
      beforeData: { previousStructureId: structureId, version },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return getFeeStructureDetail(school, newRow.id)
  }

  const [row] = await db
    .update(feeStructures)
    .set({
      name: body.name?.trim() ?? current.name,
      description: body.description !== undefined ? body.description?.trim() || null : current.description,
      effectiveDate: body.effectiveDate !== undefined ? body.effectiveDate : current.effectiveDate,
      paymentMode,
      status: body.status ?? current.status,
      lateFeePolicy: body.lateFeePolicy !== undefined ? body.lateFeePolicy : current.lateFeePolicy,
      updatedAt: new Date(),
    })
    .where(and(eq(feeStructures.id, structureId), eq(feeStructures.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The fee structure was not found.")
  }
  if (items) {
    await db.transaction(async (tx) => {
      await tx
        .delete(feeStructureInstallments)
        .where(
          and(eq(feeStructureInstallments.schoolId, school.id), eq(feeStructureInstallments.structureId, structureId)),
        )
      await tx
        .delete(feeStructureItems)
        .where(and(eq(feeStructureItems.schoolId, school.id), eq(feeStructureItems.structureId, structureId)))
      await insertStructureBundle(tx, school.id, structureId, { items, installments: installments ?? undefined }, paymentMode)
    })
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.structure_updated",
    entityType: "fee_structure",
    entityId: structureId,
    beforeData: structurePublic(current),
    afterData: structurePublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getFeeStructureDetail(school, structureId)
}

async function loadStructureBundle(schoolId: string, academicYearId: string, gradeId: string, sectionId: string) {
  const structures = await getDb()
    .select()
    .from(feeStructures)
    .where(
      and(
        eq(feeStructures.schoolId, schoolId),
        eq(feeStructures.academicYearId, academicYearId),
        eq(feeStructures.gradeId, gradeId),
        eq(feeStructures.sectionId, sectionId),
        eq(feeStructures.status, "active"),
      ),
    )
  const structureIds = structures.map((s) => s.id)
  const items =
    structureIds.length > 0
      ? await getDb()
          .select()
          .from(feeStructureItems)
          .where(
            and(eq(feeStructureItems.schoolId, schoolId), inArray(feeStructureItems.structureId, structureIds)),
          )
      : []
  const installments =
    structureIds.length > 0
      ? await getDb()
          .select()
          .from(feeStructureInstallments)
          .where(
            and(
              eq(feeStructureInstallments.schoolId, schoolId),
              inArray(feeStructureInstallments.structureId, structureIds),
            ),
          )
      : []
  return { structures, items, installments }
}

export async function copyFeeStructures(
  school: ResolvedSchool,
  actorId: string,
  body: StructureCopy,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertSectionScope(school.id, body.sourceAcademicYearId, body.sourceGradeId, body.sourceSectionId)
  for (const dest of body.destinations) {
    await assertSectionScope(school.id, dest.academicYearId, dest.gradeId, dest.sectionId)
  }
  const source = await loadStructureBundle(
    school.id,
    body.sourceAcademicYearId,
    body.sourceGradeId,
    body.sourceSectionId,
  )
  if (source.structures.length === 0) {
    throw new ApiError(400, "NO_SOURCE", "The source has no active fee structures to copy.")
  }
  const db = getDb()
  const summary: Array<{ academicYearId: string; gradeId: string; sectionId: string; created: number; skipped: number }> =
    []

  await db.transaction(async (tx) => {
    for (const dest of body.destinations) {
      let created = 0
      let skipped = 0
      const existing = await tx
        .select()
        .from(feeStructures)
        .where(
          and(
            eq(feeStructures.schoolId, school.id),
            eq(feeStructures.academicYearId, dest.academicYearId),
            eq(feeStructures.gradeId, dest.gradeId),
            eq(feeStructures.sectionId, dest.sectionId),
            eq(feeStructures.status, "active"),
          ),
        )
      const existingByName = new Map(existing.map((s) => [s.name, s]))
      for (const structure of source.structures) {
        if (existingByName.has(structure.name)) {
          if (body.conflictMode === "cancel") {
            throw new ApiError(409, "DESTINATION_EXISTS", `Destination already has "${structure.name}".`)
          }
          if (body.conflictMode === "skip") {
            skipped += 1
            continue
          }
          const prior = existingByName.get(structure.name)!
          const [inUse] = await tx
            .select({ id: studentFeeAssignments.id })
            .from(studentFeeAssignments)
            .where(
              and(
                eq(studentFeeAssignments.schoolId, school.id),
                eq(studentFeeAssignments.structureId, prior.id),
                eq(studentFeeAssignments.status, "active"),
              ),
            )
            .limit(1)
          if (inUse) {
            skipped += 1
            continue
          }
          await tx.delete(feeStructureInstallments).where(eq(feeStructureInstallments.structureId, prior.id))
          await tx.delete(feeStructureItems).where(eq(feeStructureItems.structureId, prior.id))
          await tx.delete(feeStructures).where(eq(feeStructures.id, prior.id))
        }
        const [createdStructure] = await tx
          .insert(feeStructures)
          .values({
            schoolId: school.id,
            academicYearId: dest.academicYearId,
            gradeId: dest.gradeId,
            sectionId: dest.sectionId,
            name: structure.name,
            description: structure.description,
            effectiveDate: structure.effectiveDate,
            paymentMode: structure.paymentMode,
            version: 1,
            status: structure.status === "archived" ? "inactive" : structure.status,
            lateFeePolicy: structure.lateFeePolicy,
          })
          .returning()
        if (!createdStructure) {
          continue
        }
        created += 1
        const structureItems = source.items.filter((i) => i.structureId === structure.id)
        for (const item of structureItems) {
          await tx.insert(feeStructureItems).values({
            schoolId: school.id,
            structureId: createdStructure.id,
            feeHeadId: item.feeHeadId,
            amountPaise: item.amountPaise,
            mandatory: item.mandatory,
            recurrence: item.recurrence,
            description: item.description,
            displayOrder: item.displayOrder,
          })
        }
        const structureInstallments = source.installments.filter((i) => i.structureId === structure.id)
        for (const inst of structureInstallments) {
          await tx.insert(feeStructureInstallments).values({
            schoolId: school.id,
            structureId: createdStructure.id,
            name: inst.name,
            amountPaise: inst.amountPaise,
            dueDate: inst.dueDate,
            sequence: inst.sequence,
            description: inst.description,
          })
        }
      }
      summary.push({
        academicYearId: dest.academicYearId,
        gradeId: dest.gradeId,
        sectionId: dest.sectionId,
        created,
        skipped,
      })
    }
  })

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.structure_copied",
    entityType: "fee_structure",
    afterData: { summary },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { summary }
}