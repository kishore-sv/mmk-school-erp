import type { MetadataRoute } from "next"
import { headers } from "next/headers"

import { getPublishedAdmissionWebsite } from "@/lib/admission-public-data"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const website = await getPublishedAdmissionWebsite()
  const headerList = await headers()
  const host = headerList.get("x-mmk-school-host") ?? headerList.get("host") ?? ""
  const canonical = website.seo?.canonicalUrl?.trim()
  const base = canonical || (host ? `https://${host}` : "")
  if (!base || website.settings?.websiteEnabled === false) {
    return []
  }
  return [
    {
      url: base.endsWith("/") ? base : `${base}/`,
      lastModified: website.publishedAt ? new Date(website.publishedAt) : new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ]
}