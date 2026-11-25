import { and, asc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { gradingScaleBands, schoolGradingSettings } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { GradingBandCreate, GradingBandUpdate, GradingSettingsUpdate } from "./grading.schemas"

type BandRow = typeof gradingScaleBands.$inferSelect

const DEFAULT_BANDS: Array<{ label: string; min: string; max: string; order: number }> = [
  { label: "A+", min: "91", max: "100", order: 0 },
  { label: "A", min: "81", max: "90", order: 1 },
  { label: "B+", min: "71", max: "80", order: 2 },
  { label: "B", min: "61", max: "70", order: 3 },
  { label: "C", min: "51", max: "60", order: 4 },
  { label: "D", min: "35", max: "50", order: 5 },
  { label: "E", min: "0", max: "34", order: 6 },
]

function bandPublic(row: BandRow) {
  return {
    id: row.id,
    label: row.label,
    minPercentage: row.minPercentage,
    maxPercentage: row.maxPercentage,
    displayOrder: row.displayOrder,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function ensureGrading(schoolId: string) {
  const db = getDb()
  const [existing] = await db
    .select()
    .from(schoolGradingSettings)
    .where(eq(schoolGradingSettings.schoolId, schoolId))
    .limit(1)
  if (existing) {
    return existing
  }
  const [created] = await db
    .insert(schoolGradingSettings)
    .values({ schoolId })
    .returning()
  if (!created) {
    throw new ApiError(500, "INTERNAL_ERROR", "Grading settings could not be initialized.")
  }
  const bandCount = await db
    .select({ id: gradingScaleBands.id })
    .from(gradingScaleBands)
    .where(eq(gradingScaleBands.schoolId, schoolId))
    .limit(1)
  if (bandCount.length === 0) {
    await db.insert(gradingScaleBands).values(
      DEFAULT_BANDS.map((band) => ({
        schoolId,
        label: band.label,
        minPercentage: band.min,
        maxPercentage: band.max,
        displayOrder: band.order,
      })),
    )
  }
  return created
}

async function getBand(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(gradingScaleBands)
    .where(and(eq(gradingScaleBands.schoolId, schoolId), eq(gradingScaleBands.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The grading band was not found.")
  }
  return row
}

export async function getGrading(school: ResolvedSchool) {
  const settings = await ensureGrading(school.id)
  const bands = await getDb()
    .select()
    .from(gradingScaleBands)
    .where(eq(gradingScaleBands.schoolId, school.id))
    .orderBy(asc(gradingScaleBands.displayOrder), asc(gradingScaleBands.label))
  return {
    settings: {
      passPercentage: settings.passPercentage,
      updatedAt: settings.updatedAt.toISOString(),
    },
    bands: bands.map(bandPublic),
  }
}

export async function updateGradingSettings(
  school: ResolvedSchool,
  actorId: string,
  body: GradingSettingsUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await ensureGrading(school.id)
  const passPercentage = body.passPercentage.toFixed(2)
  const db = getDb()
  const [before] = await db
    .select()
    .from(schoolGradingSettings)
    .where(eq(schoolGradingSettings.schoolId, school.id))
    .limit(1)
  const [row] = await db
    .update(schoolGradingSettings)
    .set({ passPercentage, updatedAt: new Date() })
    .where(eq(schoolGradingSettings.schoolId, school.id))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Grading settings were not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.grading_settings_updated",
    entityType: "school_grading_settings",
    entityId: school.id,
    beforeData: before ? { passPercentage: before.passPercentage } : null,
    afterData: { passPercentage: row.passPercentage },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return {
    passPercentage: row.passPercentage,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function createBand(
  school: ResolvedSchool,
  actorId: string,
  body: GradingBandCreate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await ensureGrading(school.id)
  const db = getDb()
  try {
    const [row] = await db
      .insert(gradingScaleBands)
      .values({
        schoolId: school.id,
        label: body.label,
        minPercentage: body.minPercentage.toFixed(2),
        maxPercentage: body.maxPercentage.toFixed(2),
        displayOrder: body.displayOrder ?? 0,
        description: body.description?.trim() || null,
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The grading band could not be created.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.grading_band_created",
      entityType: "grading_scale_band",
      entityId: row.id,
      afterData: bandPublic(row),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return bandPublic(row)
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    const message = error instanceof Error ? error.message.toLowerCase() : ""
    if (message.includes("duplicate") || message.includes("unique")) {
      throw new ApiError(409, "LABEL_TAKEN", "That grade label is already in use.")
    }
    throw error
  }
}

export async function updateBand(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  body: GradingBandUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getBand(school.id, id)
  const min =
    body.minPercentage !== undefined ? body.minPercentage.toFixed(2) : current.minPercentage
  const max =
    body.maxPercentage !== undefined ? body.maxPercentage.toFixed(2) : current.maxPercentage
  if (parseFloat(min) > parseFloat(max)) {
    throw new ApiError(400, "VALIDATION_ERROR", "Minimum cannot exceed maximum.")
  }
  const db = getDb()
  const [row] = await db
    .update(gradingScaleBands)
    .set({
      label: body.label ?? current.label,
      minPercentage: min,
      maxPercentage: max,
      displayOrder: body.displayOrder ?? current.displayOrder,
      description:
        body.description !== undefined ? body.description?.trim() || null : current.description,
      updatedAt: new Date(),
    })
    .where(and(eq(gradingScaleBands.id, id), eq(gradingScaleBands.schoolId, school.id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The grading band was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.grading_band_updated",
    entityType: "grading_scale_band",
    entityId: row.id,
    beforeData: bandPublic(current),
    afterData: bandPublic(row),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return bandPublic(row)
}

export async function deleteBand(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const current = await getBand(school.id, id)
  await getDb()
    .delete(gradingScaleBands)
    .where(and(eq(gradingScaleBands.id, id), eq(gradingScaleBands.schoolId, school.id)))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.grading_band_deleted",
    entityType: "grading_scale_band",
    entityId: id,
    beforeData: bandPublic(current),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
}