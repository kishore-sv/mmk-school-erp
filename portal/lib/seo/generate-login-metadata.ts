import type { Metadata } from "next"

import { tryGetPublicPortalSite } from "@/lib/portal-public-data"
import { portalMetadataForPage } from "@/lib/seo/portal-metadata"
import type { PortalSeoPageKey } from "@/lib/seo/portal-seo-defaults"

export async function generatePortalLoginMetadata(
  page: PortalSeoPageKey,
  path: string,
  fallbackTitle: string,
): Promise<Metadata> {
  const site = await tryGetPublicPortalSite()
  if (!site) {
    return {
      title: fallbackTitle,
      description: "Sign in to your school portal.",
    }
  }
  return portalMetadataForPage(site, page, path)
}