import type { MetadataRoute } from "next"

import { getPublishedAdmissionWebsite } from "@/lib/admission-public-data"

export default async function robots(): Promise<MetadataRoute.Robots> {
  try {
    const website = await getPublishedAdmissionWebsite()
    const indexable = website.seo?.indexable !== false && website.settings?.websiteEnabled !== false
    if (!indexable) {
      return { rules: { userAgent: "*", disallow: "/" } }
    }
    return {
      rules: [
        { userAgent: "*", allow: "/" },
        { userAgent: "*", disallow: ["/portal/", "/preview"] },
      ],
      sitemap: "/sitemap.xml",
    }
  } catch {
    return { rules: { userAgent: "*", disallow: "/" } }
  }
}