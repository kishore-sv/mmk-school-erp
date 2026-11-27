import { MmkBlogLogoMark } from "@/components/brand/mmk-logo"
import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared"
import { siteConfig } from "@/lib/site"

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <MmkBlogLogoMark priority />,
      url: "/",
    },
    links: [
      {
        text: siteConfig.mainSiteLabel,
        url: siteConfig.mainSiteUrl,
        active: "none",
      },
      {
        text: "Pricing",
        url: `${siteConfig.mainSiteUrl}/pricing`,
        active: "none",
      },
      {
        text: "Book a demo",
        url: `${siteConfig.mainSiteUrl}/book-demo`,
        secondary: true,
        active: "none",
      },
    ],
    themeSwitch: { enabled: false },
  }
}