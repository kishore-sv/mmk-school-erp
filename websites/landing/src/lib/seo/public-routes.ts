import type { MetadataRoute } from "next"
import { features } from "@/data/features"
import { integrations } from "@/data/integrations"
import { modules } from "@/data/modules"
import { solutions } from "@/data/solutions"
import { absoluteUrl } from "@/lib/seo/site-url"

/** Paths for static marketing pages. Keep in sync with routes under `app`. */
const staticPaths = [
  "",
  "/platform",
  "/platform/teacher-portal",
  "/platform/student-portal",
  "/platform/parent-portal",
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
  "/showcase",
  "/changelog",
] as const

const catalogPaths = [
  ...modules.map((item) => `/modules/${item.slug}`),
  ...features.map((item) => `/features/${item.slug}`),
  ...integrations.map((item) => `/integrations/${item.slug}`),
  ...solutions.map((item) => `/solutions/${item.slug}`),
]

export function buildSitemap(): MetadataRoute.Sitemap {
  const paths = [...staticPaths, ...catalogPaths]

  return paths.map((path) => ({
    url: absoluteUrl(path || "/"),
  }))
}

export function publicPathnames(): string[] {
  return [...staticPaths, ...catalogPaths].map((path) => path || "/")
}