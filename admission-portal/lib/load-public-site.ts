import { notFound } from "next/navigation"
import { pageEnabled, type PublicSitePageId } from "@/lib/public-site"

import { getAdmissionPortalContext, getPublishedAdmissionWebsite } from "@/lib/admission-public-data"
import { mapAdmissionContext, mapPublicSiteSchool, standardWebsiteFromResponse } from "@/lib/public-site-props"

export async function loadStandardPublicSitePage(pageId: PublicSitePageId) {
  const [websiteResponse, contextResponse] = await Promise.all([
    getPublishedAdmissionWebsite(),
    getAdmissionPortalContext(),
  ])

  if (websiteResponse.settings?.websiteEnabled === false) {
    notFound()
  }

  const standard = standardWebsiteFromResponse(websiteResponse)
  if (!standard) {
    notFound()
  }
  if (!pageEnabled(standard, pageId)) {
    notFound()
  }

  return {
    websiteResponse,
    contextResponse,
    standard,
    school: mapPublicSiteSchool(websiteResponse),
    context: mapAdmissionContext(contextResponse),
    settings: websiteResponse.settings,
  }
}