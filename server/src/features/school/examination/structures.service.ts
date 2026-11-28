import { and, asc, eq, inArray } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  examStructureEntries,
  examStructureEntrySubjects,
  examStructureSubjectComponents,
  examinations,
  subjects,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { assertSectionScope, getSubjectForSchool } from "./context"
import type {
  StructureCopyBody,
  StructureEntryCreate,
  StructureEntrySubjectUpsert,
  StructureEntryUpdate,
} from "./examination.schemas"

type EntryRow = typeof examStructureEntries.$inferSelect

function entryPublic(row: EntryRow) {
  return {
    id: row.id,
    academicYearId: row.academicYearId,
    gradeId: row.gradeId,
    sectionId: row.sectionId,
    name: row.name,
    code: row.code,
    displayOrder: row.displayOrder,
    description: row.description,
    category: row.category,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function validateComponentMarks(
  components: Array<{ name: string; maxMarks: number }> | undefined,
  maxMarks: number,
) {
  if (!components || components.length === 0) {
    return
  }
  const total = components.reduce((sum, item) => sum + item.maxMarks, 0)
  if (total !== maxMarks) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      `Assessment component marks (${total}) must equal the subject maximum (${maxMarks}).`,
    )
  }
}

export async function listStructureEntries(
  school: ResolvedSchool,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  await assertSectionScope(school.id, academicYearId, gradeId, sectionId)
  const rows = await getDb()
    .select()
    .from(examStructureEntries)
    .where(
      and(
        eq(examStructureEntries.schoolId, school.id),
        eq(examStructureEntries.academicYearId, academicYearId),
        eq(examStructureEntries.gradeId, gradeId),
        eq(examStructureEntries.sectionId, sectionId),
        eq(examStructureEntries.status, "active"),
      ),
    )
    .orderBy(asc(examStructureEntries.displayOrder), asc(examStructureEntries.name))
  return { entries: rows.map(entryPublic) }
}

export async function getStructureEntryDetail(school: ResolvedSchool, entryId: string) {
  const [entry] = await getDb()
    .select()
    .from(examStructureEntries)
    .where(and(eq(examStructureEntries.schoolId, school.id), eq(examStructureEntries.id, entryId)))
    .limit(1)
  if (!entry) {
    throw new ApiError(404, "NOT_FOUND", "The exam structure entry was not found.")
  }
  const subjectRows = await getDb()
    .select({
      row: examStructureEntrySubjects,
      subjectName: subjects.name,
      subjectCode: subjects.code,
    })
    .from(examStructureEntrySubjects)
    .innerJoin(subjects, eq(subjects.id, examStructureEntrySubjects.subjectId))
    .where(
      and(
        eq(examStructureEntrySubjects.schoolId, school.id),
        eq(examStructureEntrySubjects.structureEntryId, entryId),
      ),
    )
  const components =
    subjectRows.length > 0
      ? await getDb()
          .select()
          .from(examStructureSubjectComponents)
          .where(
            and(
              eq(examStructureSubjectComponents.schoolId, school.id),
              inArray(
                examStructureSubjectComponents.structureEntrySubjectId,
                subjectRows.map((item) => item.row.id),
              ),
            ),
          )
          .orderBy(asc(examStructureSubjectComponents.displayOrder))
      : []
  const componentsBySubject = new Map<string, typeof components>()
  for (const component of components) {
    const list = componentsBySubject.get(component.structureEntrySubjectId) ?? []
    list.push(component)
    componentsBySubject.set(component.structureEntrySubjectId, list)
  }
  return {
    entry: entryPublic(entry),
    subjects: subjectRows.map(({ row, subjectName, subjectCode }) => ({
      id: row.id,
      subjectId: row.subjectId,
      subjectName,
      subjectCode,
      maxMarks: row.maxMarks,
      passingMarks: row.passingMarks,
      includeInFinal: row.includeInFinal,
      instructions: row.instructions,
      components: (componentsBySubject.get(row.id) ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        maxMarks: item.maxMarks,
        displayOrder: item.displayOrder,
      })),
    })),
  }
}

export async function createStructureEntry(
  school: ResolvedSchool,
  actorId: string,
  body: StructureEntryCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertSectionScope(school.id, body.academicYearId, body.gradeId, body.sectionId)
  const db = getDb()
  try {
    const [row] = await db
      .insert(examStructureEntries)
      .values({
        schoolId: school.id,
        academicYearId: body.academicYearId,
        gradeId: body.gradeId,
        sectionId: body.sectionId,
        name: body.name.trim(),
        code: body.code?.trim() || null,
        displayOrder: body.displayOrder ?? 0,
        description: body.description?.trim() || null,
        category: body.category?.trim() || null,
        status: body.status ?? "active",
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The exam structure entry could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "examination.structure_entry_created",
      entityType: "exam_structure_entry",
      entityId: row.id,
      afterData: entryPublic(row),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return entryPublic(row)
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    const message = error instanceof Error ? error.message.toLowerCase() : ""
    if (message.includes("unique") || message.includes("duplicate")) {
      throw new ApiError(409, "NAME_TAKEN", "An examination with this name already exists for this class and section.")
    }
    throw error
  }
}

export async function updateStructureEntry(
  school: ResolvedSchool,
  actorId: string,
  entryId: string,
  body: StructureEntryUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  const [current] = await db
    .select()
    .from(examStructureEntries)
    .where(and(eq(examStructureEntries.schoolId, school.id), eq(examStructureEntries.id, entryId)))
    .limit(1)
  if (!current) {
    throw new ApiError(404, "NOT_FOUND", "The exam structure entry was not found.")
  }
  const [instance] = await db
    .select({ id: examinations.id })
    .from(examinations)
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.structureEntryId, entryId)))
    .limit(1)
  if (body.status === "archived" && instance) {
    throw new ApiError(
      409,
      "IN_USE",
      "This structure entry already has an examination instance. Archive the examination first or set status to inactive.",
    )
  }
  const [row] = await db
    .update(examStructureEntries)
    .set({
      name: body.name?.trim() ?? current.name,
      code: body.code !== undefined ? body.code?.trim() || null : current.code,
      displayOrder: body.displayOrder ?? current.displayOrder,
      description: body.description !== undefined ? body.description?.trim() || null : current.description,
      category: body.category !== undefined ? body.category?.trim() || null : current.category,
      status: body.status ?? current.status,
      updatedAt: new Date(),
    })
    .where(and(eq(examStructureEntries.id, entryId), eq(examStructureEntries.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The exam structure entry was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.structure_entry_updated",
    entityType: "exam_structure_entry",
    entityId: entryId,
    beforeData: entryPublic(current),
    afterData: entryPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return entryPublic(row)
}

export async function upsertStructureEntrySubjects(
  school: ResolvedSchool,
  actorId: string,
  entryId: string,
  body: StructureEntrySubjectUpsert,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const [entry] = await getDb()
    .select()
    .from(examStructureEntries)
    .where(and(eq(examStructureEntries.schoolId, school.id), eq(examStructureEntries.id, entryId)))
    .limit(1)
  if (!entry) {
    throw new ApiError(404, "NOT_FOUND", "The exam structure entry was not found.")
  }
  const db = getDb()
  await db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(examStructureEntrySubjects)
      .where(
        and(
          eq(examStructureEntrySubjects.schoolId, school.id),
          eq(examStructureEntrySubjects.structureEntryId, entryId),
        ),
      )
    if (existing.length > 0) {
      await tx
        .delete(examStructureSubjectComponents)
        .where(
          and(
            eq(examStructureSubjectComponents.schoolId, school.id),
            inArray(
              examStructureSubjectComponents.structureEntrySubjectId,
              existing.map((item) => item.id),
            ),
          ),
        )
      await tx
        .delete(examStructureEntrySubjects)
        .where(
          and(eq(examStructureEntrySubjects.schoolId, school.id), eq(examStructureEntrySubjects.structureEntryId, entryId)),
        )
    }
    for (const item of body.subjects) {
      await getSubjectForSchool(school.id, item.subjectId)
      validateComponentMarks(item.components, item.maxMarks)
      const [subjectRow] = await tx
        .insert(examStructureEntrySubjects)
        .values({
          schoolId: school.id,
          structureEntryId: entryId,
          subjectId: item.subjectId,
          maxMarks: item.maxMarks,
          passingMarks: item.passingMarks ?? null,
          includeInFinal: item.includeInFinal ?? true,
          instructions: item.instructions?.trim() || null,
        })
        .returning()
      if (!subjectRow) {
        throw new ApiError(500, "INTERNAL_ERROR", "Subject configuration could not be saved.")
      }
      if (item.components?.length) {
        await tx.insert(examStructureSubjectComponents).values(
          item.components.map((component, index) => ({
            schoolId: school.id,
            structureEntrySubjectId: subjectRow.id,
            name: component.name.trim(),
            maxMarks: component.maxMarks,
            displayOrder: component.displayOrder ?? index,
          })),
        )
      }
    }
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "examination.structure_subjects_updated",
      entityType: "exam_structure_entry",
      entityId: entryId,
      afterData: { subjectCount: body.subjects.length },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })
  return getStructureEntryDetail(school, entryId)
}

type CopyDestination = {
  academicYearId: string
  gradeId: string
  sectionId: string
}

async function loadStructureBundle(schoolId: string, academicYearId: string, gradeId: string, sectionId: string) {
  const entries = await getDb()
    .select()
    .from(examStructureEntries)
    .where(
      and(
        eq(examStructureEntries.schoolId, schoolId),
        eq(examStructureEntries.academicYearId, academicYearId),
        eq(examStructureEntries.gradeId, gradeId),
        eq(examStructureEntries.sectionId, sectionId),
        eq(examStructureEntries.status, "active"),
      ),
    )
  const entryIds = entries.map((item) => item.id)
  const subjectRows =
    entryIds.length > 0
      ? await getDb()
          .select()
          .from(examStructureEntrySubjects)
          .where(
            and(
              eq(examStructureEntrySubjects.schoolId, schoolId),
              inArray(examStructureEntrySubjects.structureEntryId, entryIds),
            ),
          )
      : []
  const subjectIds = subjectRows.map((item) => item.id)
  const components =
    subjectIds.length > 0
      ? await getDb()
          .select()
          .from(examStructureSubjectComponents)
          .where(
            and(
              eq(examStructureSubjectComponents.schoolId, schoolId),
              inArray(examStructureSubjectComponents.structureEntrySubjectId, subjectIds),
            ),
          )
      : []
  return { entries, subjectRows, components }
}

export async function copyExamStructure(
  school: ResolvedSchool,
  actorId: string,
  body: StructureCopyBody,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertSectionScope(
    school.id,
    body.sourceAcademicYearId,
    body.sourceGradeId,
    body.sourceSectionId,
  )
  const destinations: CopyDestination[] = body.destinations
  if (destinations.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose at least one destination class and section.")
  }
  for (const dest of destinations) {
    await assertSectionScope(school.id, dest.academicYearId, dest.gradeId, dest.sectionId)
  }
  const source = await loadStructureBundle(
    school.id,
    body.sourceAcademicYearId,
    body.sourceGradeId,
    body.sourceSectionId,
  )
  if (source.entries.length === 0) {
    throw new ApiError(400, "NO_SOURCE", "The source class and section has no active exam structure to copy.")
  }
  const db = getDb()
  const summary: Array<{
    academicYearId: string
    gradeId: string
    sectionId: string
    created: number
    skipped: number
    replaced: number
  }> = []

  await db.transaction(async (tx) => {
    for (const dest of destinations) {
      let created = 0
      let skipped = 0
      let replaced = 0
      const existing = await tx
        .select()
        .from(examStructureEntries)
        .where(
          and(
            eq(examStructureEntries.schoolId, school.id),
            eq(examStructureEntries.academicYearId, dest.academicYearId),
            eq(examStructureEntries.gradeId, dest.gradeId),
            eq(examStructureEntries.sectionId, dest.sectionId),
          ),
        )
      const existingByName = new Map(existing.map((item) => [item.name, item]))
      for (const entry of source.entries) {
        const prior = existingByName.get(entry.name)
        if (prior) {
          if (body.conflictMode === "skip") {
            skipped += 1
            continue
          }
          if (body.conflictMode === "cancel") {
            throw new ApiError(409, "DESTINATION_EXISTS", `Destination already has "${entry.name}". Review conflicts before copying.`)
          }
          const [instance] = await tx
            .select({ id: examinations.id })
            .from(examinations)
            .where(
              and(eq(examinations.schoolId, school.id), eq(examinations.structureEntryId, prior.id)),
            )
            .limit(1)
          if (instance) {
            skipped += 1
            continue
          }
          await tx.delete(examStructureEntries).where(eq(examStructureEntries.id, prior.id))
          replaced += 1
        }
        const [createdEntry] = await tx
          .insert(examStructureEntries)
          .values({
            schoolId: school.id,
            academicYearId: dest.academicYearId,
            gradeId: dest.gradeId,
            sectionId: dest.sectionId,
            name: entry.name,
            code: entry.code,
            displayOrder: entry.displayOrder,
            description: entry.description,
            category: entry.category,
            status: entry.status === "archived" ? "inactive" : entry.status,
          })
          .returning()
        if (!createdEntry) {
          throw new ApiError(500, "INTERNAL_ERROR", "Structure could not be copied.")
        }
        created += 1
        const sourceSubjects = source.subjectRows.filter((item) => item.structureEntryId === entry.id)
        for (const subject of sourceSubjects) {
          const [createdSubject] = await tx
            .insert(examStructureEntrySubjects)
            .values({
              schoolId: school.id,
              structureEntryId: createdEntry.id,
              subjectId: subject.subjectId,
              maxMarks: subject.maxMarks,
              passingMarks: subject.passingMarks,
              includeInFinal: subject.includeInFinal,
              instructions: subject.instructions,
            })
            .returning()
          if (!createdSubject) {
            continue
          }
          const sourceComponents = source.components.filter(
            (item) => item.structureEntrySubjectId === subject.id,
          )
          if (sourceComponents.length > 0) {
            await tx.insert(examStructureSubjectComponents).values(
              sourceComponents.map((component) => ({
                schoolId: school.id,
                structureEntrySubjectId: createdSubject.id,
                name: component.name,
                maxMarks: component.maxMarks,
                displayOrder: component.displayOrder,
              })),
            )
          }
        }
      }
      summary.push({
        academicYearId: dest.academicYearId,
        gradeId: dest.gradeId,
        sectionId: dest.sectionId,
        created,
        skipped,
        replaced,
      })
    }
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "examination.structure_copied",
      entityType: "exam_structure",
      afterData: { destinations: summary.length, source: body },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })
  return { summary }
}