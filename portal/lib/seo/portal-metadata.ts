import type { Metadata } from "next"

import {
  portalPageDescription,
  portalPageTitle,
  type PortalSeoPageKey,
} from "@/lib/seo/portal-seo-defaults"
import type { PublicPortalSiteResponse } from "@/lib/portal-public-types"

function absolutePageUrl(origin: string, path: string): string {
  const base = origin.replace(/\/+$/, "")
  if (path === "/" || path === "") {
    return `${base}/`
  }
  return `${base}${path.startsWith("/") ? path : `/${path}`}`
}

export function portalMetadataForPage(
  site: PublicPortalSiteResponse,
  page: PortalSeoPageKey,
  path: string,
): Metadata {
  const schoolName = site.school.name
  const title =
    page === "home" && site.seo.title?.trim()
      ? site.seo.title.trim()
      : portalPageTitle(schoolName, page)
  const description =
    page === "home" && site.seo.description?.trim()
      ? site.seo.description.trim()
      : portalPageDescription(schoolName, page)
  const indexable = site.indexable && site.seo.indexable !== false
  const canonical = absolutePageUrl(site.seo.canonicalUrl ?? site.primaryOrigin, path)
  const ogImage = site.seo.ogImageUrl ?? site.school.logoUrl ?? undefined

  return {
    title,
    description,
    keywords: site.seo.keywords,
    alternates: { canonical },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      url: canonical,
      siteName: schoolName,
      title: site.seo.ogTitle ?? title,
      description: site.seo.ogDescription ?? description,
      locale: "en_IN",
      images: ogImage ? [{ url: ogImage, alt: `${schoolName} logo` }] : undefined,
    },
    icons: site.seo.faviconUrl ? { icon: site.seo.faviconUrl } : site.school.logoUrl ? { icon: site.school.logoUrl } : undefined,
  }
}

export const privateAppMetadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
}