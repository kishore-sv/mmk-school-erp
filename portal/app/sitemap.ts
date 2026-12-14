import type { MetadataRoute } from "next"
import { headers } from "next/headers"

import { tryGetPublicPortalSite } from "@/lib/portal-public-data"
import { PORTAL_PUBLIC_SITEMAP_PATHS } from "@/lib/seo/portal-seo-defaults"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await tryGetPublicPortalSite()
  if (!site || !site.indexable || site.seo.indexable === false) {
    return []
  }
  const origin = (site.seo.canonicalUrl ?? site.primaryOrigin).replace(/\/+$/, "")
  if (!origin) {
    return []
  }
  const lastModified = site.seoUpdatedAt ? new Date(site.seoUpdatedAt) : new Date()
  return PORTAL_PUBLIC_SITEMAP_PATHS.map((path) => ({
    url: path === "/" ? `${origin}/` : `${origin}${path}`,
    lastModified,
    changeFrequency: "weekly" as const,
    priority: path === "/" ? 1 : 0.8,
  }))
}