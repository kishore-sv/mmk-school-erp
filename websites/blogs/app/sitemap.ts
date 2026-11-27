import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/seo/site-url"
import { postsNewestFirst, source } from "@/lib/source"

export default function sitemap(): MetadataRoute.Sitemap {
  const newest = postsNewestFirst()[0]
  const homeModified =
    newest?.data.date ?? newest?.data.lastModified ?? new Date("2025-11-20")

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      lastModified: homeModified,
      changeFrequency: "weekly",
      priority: 1,
    },
  ]

  const posts: MetadataRoute.Sitemap = source.getPages().map((page) => ({
    url: absoluteUrl(page.url),
    lastModified:
      page.data.lastModified ?? page.data.date ?? new Date("2025-11-05"),
    changeFrequency: "monthly",
    priority: 0.8,
  }))

  return [...staticEntries, ...posts]
}