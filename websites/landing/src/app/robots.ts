import type { MetadataRoute } from "next"
import { siteConfig } from "@/config/site"
import { productionIndexingRules } from "@/lib/seo/robots-policy"
import { absoluteUrl } from "@/lib/seo/site-url"

function indexingAllowed() {
  if (process.env.ALLOW_INDEXING === "false") return false
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return false
  return true
}

export default function robots(): MetadataRoute.Robots {
  const sitemap = absoluteUrl("/sitemap.xml")

  if (!indexingAllowed()) {
    return {
      rules: { userAgent: "*", disallow: "/" },
      sitemap,
      host: siteConfig.url,
    }
  }

  return {
    rules: productionIndexingRules(),
    sitemap,
    host: siteConfig.url,
  }
}