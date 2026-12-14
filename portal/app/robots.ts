import type { MetadataRoute } from "next"
import { headers } from "next/headers"

import { tryGetPublicPortalSite } from "@/lib/portal-public-data"
import { PORTAL_ROBOTS_DISALLOW } from "@/lib/seo/portal-seo-defaults"

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerList = await headers()
  const host = headerList.get("x-mmk-school-host") ?? headerList.get("host") ?? ""
  const site = await tryGetPublicPortalSite()
  const indexable = site?.indexable && site.seo.indexable !== false

  if (!indexable) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    }
  }

  const origin = site?.seo.canonicalUrl ?? site?.primaryOrigin
  const sitemap =
    origin && host
      ? `${origin.replace(/\/+$/, "")}/sitemap.xml`
      : host
        ? `https://${host}/sitemap.xml`
        : "/sitemap.xml"

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/parent/login", "/student/login", "/teacher/login"],
      disallow: [...PORTAL_ROBOTS_DISALLOW],
    },
    sitemap,
  }
}