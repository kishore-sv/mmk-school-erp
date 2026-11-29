export type FeeHead = {
  id: string
  name: string
  code: string
  description: string | null
  category: string | null
  defaultMandatory: boolean
  defaultRecurrence: string
  status: string
}

export type FeeStructureSummary = {
  id: string
  academicYearId: string
  gradeId: string
  sectionId: string
  name: string
  description: string | null
  effectiveDate: string | null
  paymentMode: string
  version: number
  status: string
}

export type FeeProviderConfig = {
  id: string
  provider: string
  environment: string
  merchantId: string | null
  status: string
  settings: Record<string, unknown> | null
  maskedMerchantKey: string | null
  lastVerifiedAt: string | null
  updatedAt: string
}

export const FEE_HEAD_CATEGORIES = [
  "tuition",
  "transport",
  "uniform",
  "books",
  "examination",
  "laboratory",
  "admission",
  "activity",
  "other",
] as const