import type { Metadata } from "next"
import { isStandardPublishedWebsite, type PublicSitePageId } from "@/lib/public-site"

import { getPublishedAdmissionWebsite } from "@/lib/admission-public-data"
import { standardWebsiteFromResponse } from "@/lib/public-site-props"

export function publicSiteIconMetadata(
  seo: { faviconUrl?: string | null } | undefined,
  school: { logoUrl?: string | null },
): Pick<Metadata, "icons"> {
  const icon = seo?.faviconUrl ?? school.logoUrl
  return icon ? { icons: { icon } } : {}
}

const PAGE_PATH: Record<PublicSitePageId, string> = {
  home: "",
  about: "/about",
  academics: "/academics",
  facilities: "/facilities",
  gallery: "/gallery",
  admissions: "/admissions",
  contact: "/contact",
}

export async function publicSiteMetadata(pageId: PublicSitePageId, fallbackTitle: string): Promise<Metadata> {
  try {
    const website = await getPublishedAdmissionWebsite()
    const standard = standardWebsiteFromResponse(website)
    const pageSeo = standard && isStandardPublishedWebsite(standard) ? standard.pages[pageId]?.seo : undefined
    const rootSeo = website.seo
    const title = pageSeo?.title ?? `${fallbackTitle} | ${website.school.name}`
    const description = pageSeo?.description ?? rootSeo?.description ?? `${fallbackTitle} - ${website.school.name}`
    const indexable = rootSeo?.indexable !== false && website.settings?.websiteEnabled !== false
    return {
      title,
      description,
      robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
      alternates: rootSeo?.canonicalUrl
        ? { canonical: `${rootSeo.canonicalUrl.replace(/\/$/, "")}${PAGE_PATH[pageId]}` }
        : undefined,
      ...publicSiteIconMetadata(rootSeo, website.school),
    }
  } catch {
    return { title: fallbackTitle, description: fallbackTitle }
  }
}