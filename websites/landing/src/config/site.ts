import { CANONICAL_PRODUCTION_URL, resolveSiteHostname, resolveSiteUrl } from "@/lib/seo/site-url"

export const siteConfig = {
  name: "MMK School ERP",
  shortName: "MMK",
  brandSubtitle: "School ERP",
  websiteName: "MMK School ERP",
  organizationName: "MMK School ERP",
  /** Resolved at build/runtime for metadata and links. */
  get url() {
    return resolveSiteUrl()
  },
  get domain() {
    return resolveSiteHostname()
  },
  productionUrl: CANONICAL_PRODUCTION_URL,
  email: "mmkerp@gmail.com",
  phones: ["+91 78993 04607", "+91 861 881 3147"] as const,
  /** Blog is hosted separately on the `blogs` subdomain. */
  blogUrl: "https://blogs.mmkerp.com",
  youtubeUrl: "https://www.youtube.com/@mmktechsolutions",
  locale: "en-IN",
  country: "India",
  language: "English",
  timezone: "Asia/Kolkata",
  description:
    "Simplify school administration with MMK School ERP. Manage students, teachers, attendance, academics, examinations, fees, and school operations in one integrated school management platform.",
  logo: {
    symbol: "/logo/mmk-wordmark.svg",
    wordmark: "/logo/mmk-wordmark.svg",
    wordmarkPng: "/logo/mmk-wordmark.png",
    squareLogo: "/app-square-logo.png",
    appIcon: "/app-logo.png",
  },
  social: {
    youtube: "https://www.youtube.com/@mmktechsolutions",
    blog: "https://blogs.mmkerp.com",
  },
  playstore: "https://play.google.com/store/apps/details?id=com.uolo.notes&hl=en",
  appstore: "https://apps.apple.com/in/app/uolo-learn/id1627069461",
  admissionsDemoUrl: "https://demo.admissions.mmkerp.com",
  brochure: {
    pagePath: "/brochure",
    pdfPath: "/mmk-school-erp-brochure.pdf",
    downloadFilename: "mmk-school-erp-brochure.pdf",
    title: "MMK School ERP Brochure",
  },
}

export function copyrightLine(year: number) {
  return `© ${year} ${siteConfig.name}. All rights reserved.`
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/\s/g, "")}`
}