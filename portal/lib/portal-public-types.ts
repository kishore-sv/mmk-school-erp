export type PublicPortalSiteResponse = {
  school: {
    schoolCode: string
    name: string
    email: string
    phone: string
    website: string | null
    description: string | null
    address: string
    logoUrl: string | null
    bannerUrl: string | null
  }
  portalIntro: string | null
  seo: {
    title?: string
    description?: string
    keywords?: string[]
    ogTitle?: string
    ogDescription?: string
    ogImageUrl?: string | null
    faviconUrl?: string | null
    canonicalUrl?: string
    indexable?: boolean
  }
  indexable: boolean
  publicPaths: string[]
  primaryOrigin: string
  requestHostname: string
  seoUpdatedAt: string | null
}