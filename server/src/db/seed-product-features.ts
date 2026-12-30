import { eq } from "drizzle-orm"
import { PRODUCT_FEATURES } from "@mmk/entitlements"

import type { Database } from "./index"
import { productFeatures, schoolFeatureEntitlements, schools } from "./schema"

export async function seedProductFeatures(db: Database): Promise<Map<string, string>> {
  const keyToId = new Map<string, string>()
  const existing = await db.select({ id: productFeatures.id, key: productFeatures.key }).from(productFeatures)
  for (const row of existing) {
    keyToId.set(row.key, row.id)
  }

  for (const feature of PRODUCT_FEATURES) {
    if (keyToId.has(feature.key)) {
      await db
        .update(productFeatures)
        .set({
          name: feature.name,
          description: feature.description,
          category: feature.category,
          isCore: feature.isCore,
          isActive: feature.isActive,
          displayOrder: feature.displayOrder,
          dependsOnKeys: [...feature.dependsOn],
          updatedAt: new Date(),
        })
        .where(eq(productFeatures.key, feature.key))
      continue
    }
    const [inserted] = await db
      .insert(productFeatures)
      .values({
        key: feature.key,
        name: feature.name,
        description: feature.description,
        category: feature.category,
        isCore: feature.isCore,
        isActive: feature.isActive,
        displayOrder: feature.displayOrder,
        dependsOnKeys: [...feature.dependsOn],
      })
      .returning()
    if (inserted) {
      keyToId.set(feature.key, inserted.id)
    }
  }

  const rows = await db.select({ id: productFeatures.id, key: productFeatures.key }).from(productFeatures)
  for (const row of rows) {
    keyToId.set(row.key, row.id)
  }

  for (const feature of PRODUCT_FEATURES) {
    const parentId = feature.parentKey ? keyToId.get(feature.parentKey) : null
  if (parentId) {
      await db
        .update(productFeatures)
        .set({ parentFeatureId: parentId, updatedAt: new Date() })
        .where(eq(productFeatures.key, feature.key))
    }
  }

  return keyToId
}

export async function backfillSchoolFeatureEntitlements(
  db: Database,
  keyToId: Map<string, string>,
): Promise<void> {
  const schoolRows = await db.select({ id: schools.id }).from(schools)
  const featureIds = [...keyToId.values()]

  for (const school of schoolRows) {
    const existing = await db
      .select({ featureId: schoolFeatureEntitlements.featureId })
      .from(schoolFeatureEntitlements)
      .where(eq(schoolFeatureEntitlements.schoolId, school.id))
    const have = new Set(existing.map((row) => row.featureId))
    const toInsert = featureIds.filter((id) => !have.has(id))
    if (toInsert.length === 0) {
      continue
    }
    const now = new Date()
    await db.insert(schoolFeatureEntitlements).values(
      toInsert.map((featureId) => ({
        schoolId: school.id,
        featureId,
        enabled: true,
        enabledAt: now,
      })),
    )
  }
}