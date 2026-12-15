import type { PublicSitePublishedWebsite, PublicSiteSchool } from "./types"

export function schoolOrganizationJsonLd(school: PublicSiteSchool, website: PublicSitePublishedWebsite, canonicalUrl: string) {
  const payload: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: school.name,
    url: canonicalUrl,
  }
  if (school.logoUrl) {
    payload.logo = school.logoUrl
  }
  if (school.address?.trim()) {
    payload.address = {
      "@type": "PostalAddress",
      streetAddress: school.address,
      addressCountry: "IN",
    }
  }
  if (school.email) {
    payload.email = school.email
  }
  if (school.phone) {
    payload.telephone = school.phone
  }
  if (website.erpSnapshot.board) {
    payload.description = website.branding.tagline || school.description || undefined
  }
  return payload
}