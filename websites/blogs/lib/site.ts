export const CANONICAL_BLOG_URL = "https://blogs.mmkerp.com"
export const CANONICAL_MAIN_SITE_URL = "https://www.mmkerp.com" as const
export const MAIN_SITE_ORGANIZATION_ID = `${CANONICAL_MAIN_SITE_URL}/#organization`
export const MAIN_SITE_WEBSITE_ID = `${CANONICAL_MAIN_SITE_URL}/#website`

export function resolveBlogUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_BLOG_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`
  }
  return CANONICAL_BLOG_URL
}

export const siteConfig = {
  name: "MMK School ERP Blog",
  shortName: "MMK Blog",
  organizationName: "MMK School ERP",
  productionUrl: CANONICAL_BLOG_URL,
  mainSiteUrl: CANONICAL_MAIN_SITE_URL,
  mainSiteLabel: "mmkerp.com",
  email: "mmkerp@gmail.com",
  youtubechannelUrl:"https://www.youtube.com/@mmktechsolutions",
  locale: "en-IN",
  get url() {
    return resolveBlogUrl()
  },
  description:
    "Practical articles on school ERP software, administration, and choosing the right school management platform for Indian schools.",
  logo: {
    wordmark: "/logo/mmk-wordmark.svg",
    appIcon: "/app-logo.png",
    squareLogo: "/app-square-logo.png",
  },
  social: {
    youtube: "https://www.youtube.com/@mmktechsolutions",
  },
  rss: {
    title: "MMK School ERP Blog",
    path: "/rss.xml",
  },
}

export function copyrightLine(year: number) {
  return `© ${year} ${siteConfig.organizationName}. All rights reserved.`
}