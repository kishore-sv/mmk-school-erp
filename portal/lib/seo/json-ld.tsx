import type { PublicPortalSiteResponse } from "@/lib/portal-public-types"

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}

export function schoolOrganizationJsonLd(site: PublicPortalSiteResponse) {
  const url = site.seo.canonicalUrl ?? site.primaryOrigin
  const payload: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: site.school.name,
    url,
  }
  if (site.school.logoUrl) {
    payload.logo = site.school.logoUrl
  }
  if (site.school.address.trim()) {
    payload.address = {
      "@type": "PostalAddress",
      streetAddress: site.school.address,
      addressCountry: "IN",
    }
  }
  if (site.school.email) {
    payload.email = site.school.email
  }
  if (site.school.phone) {
    payload.telephone = site.school.phone
  }
  if (site.school.website) {
    payload.sameAs = [site.school.website]
  }
  return payload
}