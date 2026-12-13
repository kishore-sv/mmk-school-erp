import { siteConfig } from "@/config/site"
import { createWebAppManifest } from "@/lib/pwa"

export default function manifest() {
  return createWebAppManifest({
    name: siteConfig.name,
    shortName: siteConfig.shortName,
    description: siteConfig.description,
    locale: siteConfig.locale,
  })
}