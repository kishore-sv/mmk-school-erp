import type { ProductFeatureDefinition } from "@/lib/entitlements"
import { PRODUCT_FEATURES, featureByKey } from "@/lib/entitlements"

export type CatalogueFeature = {
  key: string
  name: string
  description: string
  category: string
  parentKey: string | null
  isCore: boolean
  dependsOn: string[]
  displayOrder: number
}

export function mergeCatalogue(apiFeatures: CatalogueFeature[]): ProductFeatureDefinition[] {
  if (apiFeatures.length === 0) {
    return [...PRODUCT_FEATURES]
  }
  return apiFeatures.map((row) => {
    const local = featureByKey(row.key)
    return {
      key: row.key,
      name: row.name,
      description: row.description,
      category: row.category,
      parentKey: row.parentKey,
      dependsOn: row.dependsOn,
      isCore: row.isCore,
      isActive: true,
      displayOrder: row.displayOrder,
      surfaces: local?.surfaces ?? ["api"],
      schoolAdminHrefs: local?.schoolAdminHrefs,
      apiPathPrefixes: local?.apiPathPrefixes,
    }
  })
}

export function summarizeFeatureSelection(enabledKeys: Set<string>) {
  const modules = new Set<string>()
  let optional = 0
  let publicWebsite = false
  let admissions = false

  for (const key of enabledKeys) {
    const feature = featureByKey(key)
    if (!feature || feature.isCore) {
      continue
    }
    if (feature.parentKey === null && key !== "communication_chat") {
      modules.add(key)
    } else if (feature.parentKey) {
      optional += 1
    }
    if (key === "public_website" || feature.parentKey === "public_website") {
      publicWebsite = true
    }
    if (key === "admissions" || feature.parentKey === "admissions") {
      admissions = true
    }
  }

  return {
    moduleCount: modules.size,
    optionalCount: optional,
    publicWebsite,
    admissions,
  }
}