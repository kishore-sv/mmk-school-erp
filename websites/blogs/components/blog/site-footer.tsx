import Link from "next/link"
import { MmkBlogLogo } from "@/components/brand/mmk-logo"
import { siteConfig, copyrightLine } from "@/lib/site"

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-fd-border bg-fd-card">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6">
        <MmkBlogLogo />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-fd-muted-foreground">
            School administration insights from{" "}
            <a
              className="font-medium text-fd-foreground hover:underline"
              href={siteConfig.mainSiteUrl}
              rel="noreferrer"
            >
              {siteConfig.organizationName}
            </a>
            .
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <Link className="text-fd-muted-foreground hover:text-fd-foreground" href="/">
              All posts
            </Link>
            <a
              className="text-fd-muted-foreground hover:text-fd-foreground"
              href={siteConfig.mainSiteUrl}
              rel="noreferrer"
            >
              Product site
            </a>
            <a
              className="text-fd-muted-foreground hover:text-fd-foreground"
              href={`${siteConfig.mainSiteUrl}/changelog`}
              rel="noreferrer"
            >
              Changelog
            </a>
            <a
              className="text-fd-muted-foreground hover:text-fd-foreground"
              href={`${siteConfig.mainSiteUrl}/contact`}
              rel="noreferrer"
            >
              Contact
            </a>
            <Link
              className="text-fd-muted-foreground hover:text-fd-foreground"
              href={siteConfig.rss.path}
            >
              RSS
            </Link>
          </nav>
        </div>
        <p className="text-xs text-fd-muted-foreground">{copyrightLine(2025)}</p>
      </div>
    </footer>
  )
}