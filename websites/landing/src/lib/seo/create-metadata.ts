import type { Metadata } from "next"
import { seoDefaults } from "@/config/seo"
import { siteConfig } from "@/config/site"
import { absoluteUrl } from "@/lib/seo/site-url"

const defaultOgImage = {
  url: seoDefaults.ogImagePath,
  width: 1200,
  height: 630,
  alt: siteConfig.name,
}

export function createMetadata({
  title,
  description,
  path,
  noIndex = false,
}: {
  title: string
  description: string
  path: string
  noIndex?: boolean
}): Metadata {
  const url = absoluteUrl(path)
  const robots = noIndex ? { index: false, follow: false } : { index: true, follow: true }
  const pageTitle = path === "/" ? { absolute: seoDefaults.title } : title

  return {
    title: pageTitle,
    description,
    alternates: { canonical: url },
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
      type: "website",
      images: [defaultOgImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [defaultOgImage],
    },
  }
}

export function rootLayoutMetadata(): Metadata {
  const siteUrl = siteConfig.url
  const ogImage = defaultOgImage
  const googleVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim()

  return {
    metadataBase: new URL(siteUrl),
    title: { default: seoDefaults.title, template: `%s | ${siteConfig.name}` },
    description: seoDefaults.description,
    applicationName: siteConfig.name,
    authors: [{ name: siteConfig.organizationName, url: siteUrl }],
    creator: siteConfig.organizationName,
    publisher: siteConfig.organizationName,
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    alternates: {
      canonical: siteUrl,
      languages: { "en-IN": siteUrl },
      types: {
        "application/rss+xml": [
          {
            title: "MMK School ERP Blog",
            url: `${siteConfig.blogUrl}/rss.xml`,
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
      title: seoDefaults.title,
      description: seoDefaults.description,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: seoDefaults.title,
      description: seoDefaults.description,
      images: [ogImage],
    },
    icons: {
      icon: [{ url: siteConfig.logo.appIcon, type: "image/png" }],
      apple: [{ url: siteConfig.logo.appIcon, type: "image/png" }],
    },
    manifest: "/manifest.webmanifest",
    ...(googleVerification ? { verification: { google: googleVerification } } : {}),
  }
}