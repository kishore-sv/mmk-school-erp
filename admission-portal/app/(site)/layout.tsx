import { schoolOrganizationJsonLd } from "@/lib/public-site"

import { StandardSiteShell } from "@/features/public-site/standard-site-shell"
import { JsonLd } from "@/features/public-site/json-ld"
import { getAdmissionPortalContext, getPublishedAdmissionWebsite } from "@/lib/admission-public-data"
import { mapAdmissionContext, mapPublicSiteSchool, standardWebsiteFromResponse } from "@/lib/public-site-props"

export default async function PublicSiteLayout({ children }: { children: React.ReactNode }) {
  const [website, contextResponse] = await Promise.all([getPublishedAdmissionWebsite(), getAdmissionPortalContext()])
  const standard = standardWebsiteFromResponse(website)

  if (!standard || website.settings?.websiteEnabled === false) {
    return <>{children}</>
  }

  const school = mapPublicSiteSchool(website)
  const admissionContext = mapAdmissionContext(contextResponse)
  const canonical = website.seo?.canonicalUrl ?? undefined

  return (
    <>
      {canonical ? (
        <JsonLd data={schoolOrganizationJsonLd(school, standard, canonical)} />
      ) : null}
      <StandardSiteShell school={school} website={standard} context={admissionContext} settings={website.settings}>
        {children}
      </StandardSiteShell>
    </>
  )
}