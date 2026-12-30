export type PublishedWebsiteResponse = {
  platformFeatures?: {
    publicWebsite: boolean
    admissions: boolean
  }
  school: {
    name: string
    schoolCode: string
    email: string
    phone: string
    website: string | null
    description: string | null
    logoUrl: string | null
    bannerUrl: string | null
    address: string
  }
  website: Record<string, unknown>
  publicationVersion?: number
  settings?: {
    websiteEnabled: boolean
    applicationsEnabled: boolean
  }
  seo?: {
    title?: string
    description?: string
    keywords?: string[]
    ogTitle?: string
    ogDescription?: string
    ogImageUrl?: string | null
    faviconUrl?: string | null
    canonicalUrl?: string
    indexable: boolean
  }
  publishedAt: string | null
}

export type PortalThemeTokens = {
  primary: string
  secondary?: string
  background?: string
  foreground?: string
  muted: string
  mutedForeground?: string
  accent: string
  border?: string
  card?: string
  destructive?: string
}

export type PortalContextResponse = {
  platformFeatures?: {
    publicWebsite: boolean
    admissions: boolean
  }
  school: { name: string; schoolCode: string; logoUrl: string | null }
  portalTheme: PortalThemeTokens
  academicYear: {
    id: string
    name: string
    admissionStartDate: string | null
    admissionEndDate: string | null
  } | null
  cycle: {
    status: string
    opensOn: string | null
    closesOn: string | null
    applicationFeeEnabled: boolean
    defaultApplicationFeePaise: number | null
  } | null
  admissionsOpen: boolean
  applicationFeesEnabled: boolean
  eligibleClasses: Array<{ id: string; name: string; applicationFeePaise: number | null }>
  formConfig: {
    version: number
    fields: Array<{ key: string; label: string; section: string; type: string; required: boolean }>
    documents: Array<{ key: string; label: string; required: boolean }>
  }
  formConfigVersion: number
}

export type ApplicantApplicationListItem = {
  id: string
  applicationNumber: string
  status: string
  studentName: string
  gradeName?: string | null
  academicYearName?: string | null
  submittedAt?: string | null
  updatedAt: string
  paymentStatus: string
  correctionOverdue?: boolean
}