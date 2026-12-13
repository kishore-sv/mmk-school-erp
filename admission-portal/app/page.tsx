import type { Metadata } from "next"
import { Suspense } from "react"

import { PublicAdmissionsSite } from "@/features/public/public-admissions-site"
import { PublicAdmissionsSiteSkeleton } from "@/features/public/public-admissions-site-skeleton"
import {
  getAdmissionPortalContext,
  getPublishedAdmissionWebsite,
} from "@/lib/admission-public-data"

export async function generateMetadata(): Promise<Metadata> {
  try {
    const website = await getPublishedAdmissionWebsite()
    const seo = website.seo
    const title = seo?.title ?? `${website.school.name} Admissions`
    const description = seo?.description ?? `Apply for admission to ${website.school.name}.`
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
      icons: seo?.faviconUrl ? { icon: seo.faviconUrl } : undefined,
    }
  } catch {
    return {
      title: "Admissions",
      description: "School admissions information.",
    }
  }
}

async function PublicAdmissionsHome() {
  const [website, context] = await Promise.all([getPublishedAdmissionWebsite(), getAdmissionPortalContext()])
  return <PublicAdmissionsSite website={website} context={context} />
}

export default function HomePage() {
  return (
    <Suspense fallback={<PublicAdmissionsSiteSkeleton />}>
      <PublicAdmissionsHome />
    </Suspense>
  )
}