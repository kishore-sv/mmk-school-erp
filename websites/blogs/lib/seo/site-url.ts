import { siteConfig } from "@/lib/site"

export function absoluteUrl(path: string) {
  const normalized = path.startsWith("/") ? path : `/${path}`
  return new URL(normalized, siteConfig.url).href
}