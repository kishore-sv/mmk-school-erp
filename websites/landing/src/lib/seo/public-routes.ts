import type { MetadataRoute } from "next"
import { siteConfig } from "@/config/site"
import { features } from "@/data/features"
import { integrations } from "@/data/integrations"
import { modules } from "@/data/modules"
import { solutions } from "@/data/solutions"
import { lastModifiedForPublicAsset, lastModifiedForRoute } from "@/lib/seo/route-lastmod"
import { absoluteUrl } from "@/lib/seo/site-url"

/** Paths for static marketing pages. Keep in sync with routes under `app`. */
const staticPaths = [
  "",
  "/platform",
  "/platform/teacher-portal",
  "/platform/teacher-portal/profile",
  "/platform/student-portal",
  "/platform/student-portal/profile",
  "/platform/parent-portal",
  "/platform/parent-portal/profile",
  "/platform/school-admin-portal",
  "/platform/platform-administration",
  "/modules",
  "/integrations",
  "/solutions",
  "/admissions-website",
  "/mobile-app",
  "/pricing",
  "/book-demo",
  "/contact",
  "/about",
  "/security",
  "/privacy",
  "/terms",
  "/faq",
  "/resources",
  "/brochure",
  "/showcase",
  "/changelog",
] as const

const publicAssetPaths = [siteConfig.brochure.pdfPath] as const

const catalogPaths = [
  ...modules.map((item) => `/modules/${item.slug}`),
  ...features.map((item) => `/features/${item.slug}`),
  ...integrations.map((item) => `/integrations/${item.slug}`),
  ...solutions.map((item) => `/solutions/${item.slug}`),
]

const highPriorityPaths = new Set([
  "",
  "/platform",
  "/modules",
  "/pricing",
  "/book-demo",
  "/contact",
  "/faq",
  "/about",
  "/brochure",
])

export function buildSitemap(): MetadataRoute.Sitemap {
  const paths = [...staticPaths, ...catalogPaths]

  const pages: MetadataRoute.Sitemap = paths.map((path) => ({
    url: absoluteUrl(path || "/"),
    lastModified: lastModifiedForRoute(path),
    changeFrequency: (path === "" ? "weekly" : "monthly") as MetadataRoute.Sitemap[number]["changeFrequency"],
    priority:
      path === ""
        ? 1
        : highPriorityPaths.has(path)
          ? 0.9
          : path.split("/").filter(Boolean).length >= 2
            ? 0.7
            : 0.8,
  }))

  const assets: MetadataRoute.Sitemap = publicAssetPaths.map((path) => ({
    url: absoluteUrl(path),
    lastModified: lastModifiedForPublicAsset(path),
    changeFrequency: "yearly",
    priority: 0.85,
  }))

  return [...pages, ...assets]
}

export function publicPathnames(): string[] {
  return [...staticPaths, ...catalogPaths].map((path) => path || "/")
}