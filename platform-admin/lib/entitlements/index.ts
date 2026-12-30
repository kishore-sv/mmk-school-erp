export type { FeatureSurface, ProductFeatureDefinition } from "./types"
export { PRODUCT_FEATURES } from "./catalogue"
export {
  allFeatureKeys,
  coreFeatureKeys,
  computeEffectiveEnabledKeys,
  defaultEnabledFeatureKeys,
  descendantsToDisable,
  detectCircularDependencies,
  expandFeatureSelection,
  featureByKey,
  validateFeatureSelection,
} from "./validate"
export {
  API_FEATURE_AUTH_ALLOWLIST_PREFIXES,
  apiFeatureRequirement,
  buildApiFeatureRules,
  buildSchoolAdminHrefMap,
  categoriesForSelector,
  featuresByCategory,
  expoHrefToPortalPath,
  isPortalRouteEnabled,
  mobileFeatureForRoute,
  mobileLinkEnabled,
  parentModuleKeys,
  portalFeatureForHref,
  schoolAdminFeatureForHref,
  schoolAdminFeatureForSectionHref,
  surfaceFeatures,
  type ApiFeatureRule,
} from "./maps"