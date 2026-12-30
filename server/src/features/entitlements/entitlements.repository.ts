import { desc, eq, inArray } from "drizzle-orm"

import type { Database } from "../../db"

export type DbLike = Pick<Database, "select" | "insert" | "update" | "delete">
import {
  platformAdminUsers,
  productFeatures,
  schoolFeatureEntitlementEvents,
  schoolFeatureEntitlements,
  schools,
} from "../../db/schema"

export type SchoolFeatureRow = {
  featureKey: string
  enabled: boolean
  featureId: string
}

export async function listProductFeatures(db: Database) {
  return db
    .select({
      id: productFeatures.id,
      key: productFeatures.key,
      name: productFeatures.name,
      description: productFeatures.description,
      category: productFeatures.category,
      parentFeatureId: productFeatures.parentFeatureId,
      isCore: productFeatures.isCore,
      isActive: productFeatures.isActive,
      displayOrder: productFeatures.displayOrder,
      dependsOnKeys: productFeatures.dependsOnKeys,
    })
    .from(productFeatures)
    .where(eq(productFeatures.isActive, true))
    .orderBy(productFeatures.displayOrder)
}

export async function loadSchoolEntitlementRows(db: Database, schoolId: string): Promise<SchoolFeatureRow[]> {
  const rows = await db
    .select({
      featureKey: productFeatures.key,
      enabled: schoolFeatureEntitlements.enabled,
      featureId: productFeatures.id,
    })
    .from(schoolFeatureEntitlements)
    .innerJoin(productFeatures, eq(productFeatures.id, schoolFeatureEntitlements.featureId))
    .where(eq(schoolFeatureEntitlements.schoolId, schoolId))
  return rows
}

export async function loadSchoolFeaturesMeta(db: Database, schoolId: string) {
  const [row] = await db
    .select({
      featuresRevision: schools.featuresRevision,
      featuresUpdatedAt: schools.featuresUpdatedAt,
    })
    .from(schools)
    .where(eq(schools.id, schoolId))
    .limit(1)
  return row ?? null
}

export async function upsertSchoolEntitlements(
  tx: DbLike,
  input: {
    schoolId: string
    actorId: string
    enabledKeys: Set<string>
    reason?: string | null
  },
): Promise<{ revision: number; updatedAt: Date }> {
  const features = await tx.select().from(productFeatures)
  const existingRows = await tx
    .select()
    .from(schoolFeatureEntitlements)
    .where(eq(schoolFeatureEntitlements.schoolId, input.schoolId))
  const byFeatureId = new Map(existingRows.map((row) => [row.featureId, row]))
  const now = new Date()

  for (const feature of features) {
    const shouldEnable = feature.isCore || input.enabledKeys.has(feature.key)
    const existing = byFeatureId.get(feature.id)
    const previous = existing?.enabled ?? null
    if (existing) {
      if (existing.enabled === shouldEnable) {
        continue
      }
      await tx
        .update(schoolFeatureEntitlements)
        .set({
          enabled: shouldEnable,
          enabledAt: shouldEnable ? now : existing.enabledAt,
          enabledBy: shouldEnable ? input.actorId : existing.enabledBy,
          updatedBy: input.actorId,
          updatedAt: now,
        })
        .where(eq(schoolFeatureEntitlements.id, existing.id))
    } else {
      await tx.insert(schoolFeatureEntitlements).values({
        schoolId: input.schoolId,
        featureId: feature.id,
        enabled: shouldEnable,
        enabledAt: shouldEnable ? now : null,
        enabledBy: shouldEnable ? input.actorId : null,
        updatedBy: input.actorId,
      })
    }
    if (previous !== shouldEnable) {
      await tx.insert(schoolFeatureEntitlementEvents).values({
        schoolId: input.schoolId,
        featureId: feature.id,
        previousEnabled: previous,
        newEnabled: shouldEnable,
        actorPlatformAdminId: input.actorId,
        reason: input.reason ?? null,
      })
    }
  }

  const [current] = await tx
    .select({ featuresRevision: schools.featuresRevision })
    .from(schools)
    .where(eq(schools.id, input.schoolId))
    .limit(1)
  const nextRevision = (current?.featuresRevision ?? 0) + 1

  const [school] = await tx
    .update(schools)
    .set({
      featuresRevision: nextRevision,
      featuresUpdatedAt: now,
      updatedAt: now,
    })
    .where(eq(schools.id, input.schoolId))
    .returning({
      featuresRevision: schools.featuresRevision,
      featuresUpdatedAt: schools.featuresUpdatedAt,
    })

  return {
    revision: school?.featuresRevision ?? nextRevision,
    updatedAt: school?.featuresUpdatedAt ?? now,
  }
}

export async function insertInitialSchoolEntitlements(
  tx: DbLike,
  schoolId: string,
  actorId: string,
  enabledKeys: Set<string>,
) {
  const features = await tx.select().from(productFeatures)
  const now = new Date()
  if (features.length === 0) {
    return
  }
  await tx.insert(schoolFeatureEntitlements).values(
    features.map((feature) => ({
      schoolId,
      featureId: feature.id,
      enabled: feature.isCore || enabledKeys.has(feature.key),
      enabledAt: now,
      enabledBy: actorId,
      updatedBy: actorId,
    })),
  )
  await tx
    .update(schools)
    .set({ featuresUpdatedAt: now, updatedAt: now })
    .where(eq(schools.id, schoolId))
}

export async function latestFeatureChangeActor(db: Database, schoolId: string) {
  const [row] = await db
    .select({
      createdAt: schoolFeatureEntitlementEvents.createdAt,
      adminName: platformAdminUsers.name,
      adminEmail: platformAdminUsers.email,
    })
    .from(schoolFeatureEntitlementEvents)
    .leftJoin(platformAdminUsers, eq(platformAdminUsers.id, schoolFeatureEntitlementEvents.actorPlatformAdminId))
    .where(eq(schoolFeatureEntitlementEvents.schoolId, schoolId))
    .orderBy(desc(schoolFeatureEntitlementEvents.createdAt))
    .limit(1)
  return row ?? null
}

export async function featureIdsForKeys(db: Database, keys: string[]) {
  if (keys.length === 0) {
    return []
  }
  return db
    .select({ id: productFeatures.id, key: productFeatures.key })
    .from(productFeatures)
    .where(inArray(productFeatures.key, keys))
}