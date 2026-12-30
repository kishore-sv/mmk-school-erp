import { PRODUCT_FEATURES } from "./catalogue"

const byKey = new Map(PRODUCT_FEATURES.map((feature) => [feature.key, feature]))

export function featureByKey(key: string) {
  return byKey.get(key)
}

export function allFeatureKeys(): string[] {
  return PRODUCT_FEATURES.filter((f) => f.isActive).map((f) => f.key)
}

export function coreFeatureKeys(): string[] {
  return PRODUCT_FEATURES.filter((f) => f.isCore && f.isActive).map((f) => f.key)
}

/** Default enabled keys for new schools (full product parity). */
export function defaultEnabledFeatureKeys(): string[] {
  return allFeatureKeys()
}

function ancestorKeys(key: string): string[] {
  const chain: string[] = []
  let current = byKey.get(key)
  while (current?.parentKey) {
    chain.push(current.parentKey)
    current = byKey.get(current.parentKey)
  }
  return chain
}

function descendantKeys(key: string): string[] {
  const children = PRODUCT_FEATURES.filter((f) => f.parentKey === key).map((f) => f.key)
  const out: string[] = [...children]
  for (const child of children) {
    out.push(...descendantKeys(child))
  }
  return out
}

/** Expand selection with dependencies and ancestors required for tree consistency. */
export function expandFeatureSelection(selected: Iterable<string>): Set<string> {
  const expanded = new Set<string>()
  for (const key of selected) {
    if (!byKey.has(key)) {
      continue
    }
    expanded.add(key)
    const feature = byKey.get(key)!
    for (const dep of feature.dependsOn) {
      expanded.add(dep)
    }
    for (const ancestor of ancestorKeys(key)) {
      expanded.add(ancestor)
    }
  }
  for (const key of coreFeatureKeys()) {
    expanded.add(key)
  }
  return expanded
}

export function validateFeatureSelection(selected: Iterable<string>): { ok: true; keys: string[] } | { ok: false; message: string } {
  const keys = [...expandFeatureSelection(selected)]
  for (const key of keys) {
    const feature = byKey.get(key)
    if (!feature) {
      return { ok: false, message: `Unknown feature key: ${key}` }
    }
    if (!feature.isActive) {
      return { ok: false, message: `Feature is not available: ${feature.name}` }
    }
    for (const dep of feature.dependsOn) {
      if (!keys.includes(dep)) {
        const depFeature = byKey.get(dep)
        return {
          ok: false,
          message: `${feature.name} requires ${depFeature?.name ?? dep} to be enabled.`,
        }
      }
    }
    for (const ancestor of ancestorKeys(key)) {
      if (!keys.includes(ancestor)) {
        const ancestorFeature = byKey.get(ancestor)
        return {
          ok: false,
          message: `${feature.name} requires ${ancestorFeature?.name ?? ancestor} to be enabled.`,
        }
      }
    }
  }
  return { ok: true, keys }
}

/** Keys that would be turned off when disabling a parent (enabled descendants). */
export function descendantsToDisable(parentKey: string, currentlyEnabled: Set<string>): string[] {
  const descendants = descendantKeys(parentKey)
  return descendants.filter((key) => currentlyEnabled.has(key) && !byKey.get(key)?.isCore)
}

export function computeEffectiveEnabledKeys(
  storedEnabled: Set<string>,
): Set<string> {
  const effective = new Set<string>()
  for (const key of coreFeatureKeys()) {
    effective.add(key)
  }
  for (const key of storedEnabled) {
    const feature = byKey.get(key)
    if (!feature?.isActive) {
      continue
    }
    let parentOk = true
    for (const ancestor of ancestorKeys(key)) {
      if (!storedEnabled.has(ancestor) && !byKey.get(ancestor)?.isCore) {
        parentOk = false
        break
      }
    }
    if (!parentOk) {
      continue
    }
    for (const dep of feature.dependsOn) {
      if (!storedEnabled.has(dep) && !byKey.get(dep)?.isCore) {
        parentOk = false
        break
      }
    }
    if (parentOk) {
      effective.add(key)
    }
  }
  return effective
}

export function detectCircularDependencies(): string[] {
  const errors: string[] = []
  function visit(key: string, stack: Set<string>, path: string[]) {
    if (stack.has(key)) {
      errors.push(`Circular dependency: ${[...path, key].join(" -> ")}`)
      return
    }
    const feature = byKey.get(key)
    if (!feature) {
      return
    }
    stack.add(key)
    for (const dep of feature.dependsOn) {
      visit(dep, stack, [...path, key])
    }
    stack.delete(key)
  }
  for (const feature of PRODUCT_FEATURES) {
    visit(feature.key, new Set(), [])
  }
  return errors
}