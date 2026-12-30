export type FeatureSurface =
  | "school_admin"
  | "portal_teacher"
  | "portal_student"
  | "portal_parent"
  | "mobile"
  | "public_website"
  | "admissions"
  | "api"

export type ProductFeatureDefinition = {
  key: string
  name: string
  description: string
  category: string
  parentKey: string | null
  dependsOn: readonly string[]
  isCore: boolean
  isActive: boolean
  displayOrder: number
  surfaces: readonly FeatureSurface[]
  schoolAdminHrefs?: readonly string[]
  apiPathPrefixes?: readonly string[]
  portalTeacherHrefs?: readonly string[]
  portalStudentHrefs?: readonly string[]
  portalParentHrefs?: readonly string[]
  mobileRoutes?: readonly string[]
}