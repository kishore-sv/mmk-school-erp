import type { Metadata } from "next"
import { Suspense } from "react"

import { HomePage } from "@/features/public-site/pages/home-page"
import { PublicAdmissionsSiteSkeleton } from "@/features/public/public-admissions-site-skeleton"
import { PublicAdmissionsSite } from "@/features/public/public-admissions-site"
import { loadStandardPublicSitePage } from "@/lib/load-public-site"
import { getAdmissionPortalContext, getPublishedAdmissionWebsite } from "@/lib/admission-public-data"
import { publicSiteIconMetadata } from "@/lib/public-site-metadata"
import { standardWebsiteFromResponse } from "@/lib/public-site-props"

export async function generateMetadata(): Promise<Metadata> {
  try {
    const website = await getPublishedAdmissionWebsite()
    const seo = website.seo
    const title = seo?.title ?? `${website.school.name}`
    const description = seo?.description ?? `Official website for ${website.school.name}.`
    const indexable = seo?.indexable !== false && website.settings?.websiteEnabled !== false
    return {
      title,
      description,
      keywords: seo?.keywords,
      robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
      openGraph: {
        title: seo?.ogTitle ?? title,
        description: seo?.ogDescription ?? description,
        images: seo?.ogImageUrl ? [{ url: seo.ogImageUrl }] : undefined,
      },
      alternates: seo?.canonicalUrl ? { canonical: seo.canonicalUrl } : undefined,
      ...publicSiteIconMetadata(seo, website.school),
    }
  } catch {
    return { title: "School website", description: "School website." }
  }
}

async function PublicHome() {
  const [website, context] = await Promise.all([getPublishedAdmissionWebsite(), getAdmissionPortalContext()])
  const standard = standardWebsiteFromResponse(website)
  if (!standard) {
    return <PublicAdmissionsSite website={website} context={context} />
  }
  if (website.settings?.websiteEnabled === false) {
    return <PublicAdmissionsSite website={website} context={context} />
  }
  const data = await loadStandardPublicSitePage("home")
  return <HomePage school={data.school} website={data.standard} context={data.context} />
}

export default function Home() {
  return (
    <Suspense fallback={<PublicAdmissionsSiteSkeleton />}>
      <PublicHome />
    </Suspense>
  )
}