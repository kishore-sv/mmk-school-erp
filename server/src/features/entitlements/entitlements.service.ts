import {
  PRODUCT_FEATURES,
  computeEffectiveEnabledKeys,
  defaultEnabledFeatureKeys,
  expandFeatureSelection,
  featureByKey,
  validateFeatureSelection,
} from "@mmk/entitlements"

import { getDb } from "../../db"
import {
  insertInitialSchoolEntitlements,
  latestFeatureChangeActor,
  listProductFeatures,
  loadSchoolEntitlementRows,
  loadSchoolFeaturesMeta,
  upsertSchoolEntitlements,
} from "./entitlements.repository"
import { invalidateSchoolFeaturesCache, readCachedSchoolFeatures, writeCachedSchoolFeatures } from "./entitlements.cache"
import { insertAudit } from "../platform/audit/audit.repository"
import { emitSchoolFeaturesUpdated } from "./entitlements.realtime"

export function defaultEnabledKeysSet(): Set<string> {
  return new Set(defaultEnabledFeatureKeys())
}

export async function getEffectiveEnabledKeys(schoolId: string): Promise<{
  revision: number
  updatedAt: Date | null
  enabledKeys: Set<string>
}> {
  const db = getDb()
  const meta = await loadSchoolFeaturesMeta(db, schoolId)
  const revision = meta?.featuresRevision ?? 1
  const cached = await readCachedSchoolFeatures(schoolId, revision)
  if (cached) {
    return {
      revision: cached.revision,
      updatedAt: cached.updatedAt ? new Date(cached.updatedAt) : meta?.featuresUpdatedAt ?? null,
      enabledKeys: new Set(cached.enabledKeys),
    }
  }

  const rows = await loadSchoolEntitlementRows(db, schoolId)
  const stored = new Set<string>()
  for (const row of rows) {
    if (row.enabled) {
      stored.add(row.featureKey)
    }
  }
  const effective = computeEffectiveEnabledKeys(stored)
  const enabledKeys = [...effective]
  const updatedAt = meta?.featuresUpdatedAt ?? null
  await writeCachedSchoolFeatures(schoolId, {
    revision,
    updatedAt: updatedAt?.toISOString() ?? new Date().toISOString(),
    enabledKeys,
  })
  return { revision, updatedAt, enabledKeys: effective }
}

export async function isFeatureEnabled(schoolId: string, featureKey: string): Promise<boolean> {
  const { enabledKeys } = await getEffectiveEnabledKeys(schoolId)
  if (enabledKeys.has(featureKey)) {
    return true
  }
  const feature = featureByKey(featureKey)
  if (!feature?.parentKey) {
    return false
  }
  return enabledKeys.has(feature.parentKey)
}

export async function getSchoolFeaturesPayload(schoolId: string) {
  const db = getDb()
  const { revision, updatedAt, enabledKeys } = await getEffectiveEnabledKeys(schoolId)
  const features = PRODUCT_FEATURES.filter((f) => f.isActive).map((f) => ({
    key: f.key,
    name: f.name,
    category: f.category,
    parentKey: f.parentKey,
    isCore: f.isCore,
    enabled: enabledKeys.has(f.key),
  }))
  return {
    revision,
    updatedAt: updatedAt?.toISOString() ?? null,
    enabledKeys: [...enabledKeys],
    features,
  }
}

export async function getPlatformCatalogue() {
  const db = getDb()
  const rows = await listProductFeatures(db)
  const parentIds = new Set(rows.map((r) => r.parentFeatureId).filter(Boolean))
  const idToKey = new Map(rows.map((r) => [r.id, r.key]))
  return rows.map((row) => ({
    key: row.key,
    name: row.name,
    description: row.description,
    category: row.category,
    parentKey: row.parentFeatureId ? (idToKey.get(row.parentFeatureId) ?? null) : null,
    isCore: row.isCore,
    dependsOn: row.dependsOnKeys ?? [],
    displayOrder: row.displayOrder,
  }))
}

export async function getPlatformSchoolFeatures(schoolId: string) {
  const payload = await getSchoolFeaturesPayload(schoolId)
  const db = getDb()
  const lastChange = await latestFeatureChangeActor(db, schoolId)
  return {
    ...payload,
    lastChange: lastChange
      ? {
          at: lastChange.createdAt?.toISOString() ?? null,
          byName: lastChange.adminName,
          byEmail: lastChange.adminEmail,
        }
      : null,
  }
}

export async function updateSchoolFeatures(input: {
  schoolId: string
  actorId: string
  featureKeys: string[]
  reason?: string | null
  meta: { ipAddress: string; userAgent: string | null; correlationId?: string }
}) {
  const validated = validateFeatureSelection(input.featureKeys)
  if (!validated.ok) {
    throw new Error(validated.message)
  }
  const expanded = expandFeatureSelection(validated.keys)
  const db = getDb()
  const before = await getSchoolFeaturesPayload(input.schoolId)
  const result = await db.transaction(async (tx) => {
    const updated = await upsertSchoolEntitlements(tx, {
      schoolId: input.schoolId,
      actorId: input.actorId,
      enabledKeys: expanded,
      reason: input.reason,
    })
    await insertAudit(tx, {
      actorAdminId: input.actorId,
      action: "school.features_updated",
      entityType: "school",
      entityId: input.schoolId,
      beforeData: { enabledKeys: before.enabledKeys },
      afterData: { enabledKeys: [...expanded] },
      reason: input.reason ?? null,
      ipAddress: input.meta.ipAddress,
      userAgent: input.meta.userAgent,
      correlationId: input.meta.correlationId,
    })
    return updated
  })
  await invalidateSchoolFeaturesCache(input.schoolId)
  await emitSchoolFeaturesUpdated(input.schoolId, result.revision)
  return getPlatformSchoolFeatures(input.schoolId)
}

export async function applyInitialSchoolFeatures(
  tx: import("./entitlements.repository").DbLike,
  schoolId: string,
  actorId: string,
  featureKeys?: string[] | null,
) {
  const keys =
    featureKeys && featureKeys.length > 0
      ? expandFeatureSelection(featureKeys)
      : defaultEnabledKeysSet()
  const validated = validateFeatureSelection(keys)
  if (!validated.ok) {
    throw new Error(validated.message)
  }
  await insertInitialSchoolEntitlements(tx, schoolId, actorId, expandFeatureSelection(validated.keys))
}

export { validateFeatureSelection, expandFeatureSelection } from "@mmk/entitlements"
export { descendantsToDisable } from "@mmk/entitlements"