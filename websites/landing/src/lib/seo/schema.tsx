import { modules } from "@/data/modules"
import { siteConfig } from "@/config/site"
import { absoluteUrl } from "@/lib/seo/site-url"

export const ORGANIZATION_ENTITY_ID = `${siteConfig.productionUrl}/#organization`
export const WEBSITE_ENTITY_ID = `${siteConfig.productionUrl}/#website`
export const SOFTWARE_ENTITY_ID = `${siteConfig.productionUrl}/#software`

export function organizationJsonLd() {
  const logoUrl = absoluteUrl(siteConfig.logo.wordmarkPng, siteConfig.productionUrl)
  const sameAs = [siteConfig.social.youtube, siteConfig.social.blog].filter(Boolean)

  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ENTITY_ID,
    name: siteConfig.organizationName,
    alternateName: [siteConfig.name, "MMK ERP", "MMKERP"],
    url: siteConfig.productionUrl,
    logo: logoUrl,
    email: siteConfig.email,
    description: siteConfig.description,
    areaServed: { "@type": "Country", name: siteConfig.country },
    knowsAbout: [
      "School management software",
      "School ERP software",
      "School administration",
      "Indian K-12 schools",
    ],
    sameAs,
    contactPoint: siteConfig.phones.map((telephone) => ({
      "@type": "ContactPoint",
      telephone,
      contactType: "sales",
      areaServed: "IN",
      availableLanguage: ["English"],
    })),
  }
}

export function websiteJsonLd() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ENTITY_ID,
    name: siteConfig.websiteName,
    alternateName: [siteConfig.name, "mmkerp.com"],
    url: siteConfig.productionUrl,
    inLanguage: siteConfig.locale,
    description: siteConfig.description,
    publisher: { "@id": ORGANIZATION_ENTITY_ID },
    about: { "@id": SOFTWARE_ENTITY_ID },
  }
}

export function softwareJsonLd() {
  return {
    "@type": "SoftwareApplication",
    "@id": SOFTWARE_ENTITY_ID,
    name: siteConfig.name,
    alternateName: ["MMKERP", "MMK ERP"],
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "School Management Software",
    operatingSystem: "Web, Android, iOS",
    url: siteConfig.productionUrl,
    description: siteConfig.description,
    featureList: modules.map((item) => item.title),
    audience: {
      "@type": "EducationalAudience",
      educationalRole: "school administrator",
      geographicArea: { "@type": "Country", name: siteConfig.country },
    },
    countriesSupported: "IN",
    inLanguage: siteConfig.locale,
    isPartOf: { "@id": WEBSITE_ENTITY_ID },
    publisher: { "@id": ORGANIZATION_ENTITY_ID },
  }
}

export function globalSiteGraphJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [organizationJsonLd(), websiteJsonLd(), softwareJsonLd()],
  }
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}

export function faqJsonLd(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  }
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}