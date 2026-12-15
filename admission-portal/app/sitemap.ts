import type { MetadataRoute } from "next"
import { headers } from "next/headers"
import { isStandardPublishedWebsite, sitemapPaths } from "@/lib/public-site"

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
  const root = base.endsWith("/") ? base.slice(0, -1) : base
  const lastModified = website.publishedAt ? new Date(website.publishedAt) : new Date()

  if (!isStandardPublishedWebsite(website.website)) {
    return [{ url: `${root}/`, lastModified, changeFrequency: "weekly", priority: 1 }]
  }

  return sitemapPaths(website.website).map((path) => ({
    url: path === "/" ? `${root}/` : `${root}${path}`,
    lastModified,
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : 0.8,
  }))
}