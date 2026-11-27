import type { MetadataRoute } from "next"
import { siteConfig } from "@/config/site"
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

  const searchCrawlers = [
    "Googlebot",
    "Google-Extended",
    "OAI-SearchBot",
    "ChatGPT-User",
    "PerplexityBot",
    "Applebot-Extended",
    "anthropic-ai",
    "ClaudeBot",
  ] as const

  return {
    rules: [
      { userAgent: "*", allow: "/" },
      ...searchCrawlers.map((userAgent) => ({ userAgent, allow: "/" as const })),
    ],
    sitemap,
    host: siteConfig.url,
  }
}