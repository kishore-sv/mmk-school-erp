import { siteConfig, MAIN_SITE_ORGANIZATION_ID, MAIN_SITE_WEBSITE_ID } from "@/lib/site"
import { absoluteUrl } from "@/lib/seo/site-url"

export const BLOG_ENTITY_ID = `${siteConfig.productionUrl}/#blog`

export function publisherOrganizationJsonLd() {
  const logoUrl = new URL(siteConfig.logo.squareLogo, siteConfig.mainSiteUrl).href

  return {
    "@type": "Organization",
    "@id": MAIN_SITE_ORGANIZATION_ID,
    name: siteConfig.organizationName,
    alternateName: ["MMK ERP", "MMKERP", "MMK School ERP"],
    url: siteConfig.mainSiteUrl,
    logo: logoUrl,
    email: siteConfig.email,
    sameAs: [siteConfig.social.youtube, siteConfig.productionUrl],
  }
}

export function blogJsonLd() {
  return {
    "@type": "Blog",
    "@id": BLOG_ENTITY_ID,
    name: siteConfig.name,
    description: siteConfig.description,
    url: siteConfig.productionUrl,
    inLanguage: siteConfig.locale,
    publisher: { "@id": MAIN_SITE_ORGANIZATION_ID },
    isPartOf: {
      "@type": "WebSite",
      "@id": MAIN_SITE_WEBSITE_ID,
      name: siteConfig.organizationName,
      url: siteConfig.mainSiteUrl,
    },
  }
}

export function blogGraphJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [publisherOrganizationJsonLd(), blogJsonLd()],
  }
}

export type BlogPostingSchemaInput = {
  headline: string
  description: string
  path: string
  datePublished: Date
  dateModified?: Date
  author: string
}

export function blogPostingJsonLd({
  headline,
  description,
  path,
  datePublished,
  dateModified,
  author,
}: BlogPostingSchemaInput) {
  const pageUrl = absoluteUrl(path)
  const imageUrl = absoluteUrl(siteConfig.logo.squareLogo)

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${pageUrl}#article`,
    headline,
    description,
    inLanguage: siteConfig.locale,
    datePublished: datePublished.toISOString(),
    dateModified: (dateModified ?? datePublished).toISOString(),
    author: {
      "@type": "Organization",
      name: author,
      url: siteConfig.mainSiteUrl,
    },
    publisher: { "@id": MAIN_SITE_ORGANIZATION_ID },
    image: imageUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": pageUrl,
    },
    isPartOf: { "@id": BLOG_ENTITY_ID },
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