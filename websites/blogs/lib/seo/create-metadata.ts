import type { Metadata } from "next"
import { siteConfig } from "@/lib/site"
import { absoluteUrl } from "@/lib/seo/site-url"

const defaultOgImage = {
  url: siteConfig.logo.squareLogo,
  width: 512,
  height: 512,
  alt: siteConfig.organizationName,
}

export function createMetadata({
  title,
  description,
  path,
  noIndex = false,
  article,
}: {
  title: string
  description: string
  path: string
  noIndex?: boolean
  article?: {
    publishedTime: Date
    modifiedTime?: Date
    authors: string[]
  }
}): Metadata {
  const url = absoluteUrl(path)
  const robots = noIndex ? { index: false, follow: false } : { index: true, follow: true }
  const openGraphType = article ? "article" : "website"

  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: {
        "application/rss+xml": [
          {
            title: siteConfig.rss.title,
            url: absoluteUrl(siteConfig.rss.path),
          },
        ],
      },
    },
    robots: {
      ...robots,
      googleBot: {
        ...robots,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.name,
      locale: "en_IN",
      type: openGraphType,
      images: [defaultOgImage],
      ...(article
        ? {
            publishedTime: article.publishedTime.toISOString(),
            modifiedTime: (article.modifiedTime ?? article.publishedTime).toISOString(),
            authors: article.authors,
            section: "School ERP",
          }
        : {}),
    },
    ...(article
      ? {
          authors: article.authors.map((name) => ({
            name,
            url: siteConfig.mainSiteUrl,
          })),
        }
      : {}),
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [defaultOgImage.url],
    },
  }
}

export function rootLayoutMetadata(): Metadata {
  const siteUrl = siteConfig.url

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: siteConfig.name,
      template: `%s | ${siteConfig.shortName}`,
    },
    description: siteConfig.description,
    applicationName: siteConfig.name,
    authors: [{ name: siteConfig.organizationName, url: siteConfig.mainSiteUrl }],
    creator: siteConfig.organizationName,
    publisher: siteConfig.organizationName,
    alternates: {
      canonical: siteUrl,
      languages: { "en-IN": siteUrl },
      types: {
        "application/rss+xml": [
          {
            title: siteConfig.rss.title,
            url: absoluteUrl(siteConfig.rss.path),
          },
        ],
      },
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      url: siteUrl,
      siteName: siteConfig.name,
      title: siteConfig.name,
      description: siteConfig.description,
      images: [defaultOgImage],
    },
    twitter: {
      card: "summary_large_image",
      title: siteConfig.name,
      description: siteConfig.description,
      images: [defaultOgImage.url],
    },
    icons: {
      icon: [{ url: siteConfig.logo.appIcon, type: "image/png" }],
      apple: [{ url: siteConfig.logo.appIcon, type: "image/png" }],
    },
    manifest: "/manifest.webmanifest",
  }
}