import {
  themeStyleProps,
  type PublicSiteAdmissionContext,
  type PublicSitePublishedWebsite,
  type PublicSiteSchool,
  type PublicSiteSettings,
} from "@/lib/public-site"

import { ApplicantAuthProvider } from "@/features/auth/applicant-auth"
import { SiteFooter } from "@/features/public-site/site-footer"
import { SiteHeader } from "@/features/public-site/site-header"
import { SiteTopBar } from "@/features/public-site/site-top-bar"
import { Suspense } from "react"

export function StandardSiteShell({
  school,
  website,
  context,
  settings,
  children,
}: {
  school: PublicSiteSchool
  website: PublicSitePublishedWebsite
  context: PublicSiteAdmissionContext
  settings?: PublicSiteSettings
  children: React.ReactNode
}) {
  const topBar = (() => {
    const banner = website.banner
    if (banner) {
      if (banner.enabled && banner.text.trim()) {
        return { text: banner.text.trim(), textAlign: banner.textAlign }
      }
      return null
    }
    const legacy =
      website.academics.boardNote?.trim() ||
      (website.erpSnapshot.board ? `${website.erpSnapshot.board} curriculum` : "")
    return legacy ? { text: legacy, textAlign: "center" as const } : null
  })()

  return (
    <div className="min-h-svh bg-background text-foreground" style={themeStyleProps(website.theme)}>
      <Suspense fallback={null}>
        <ApplicantAuthProvider theme={website.theme}>
          {topBar ? <SiteTopBar text={topBar.text} textAlign={topBar.textAlign} /> : null}
          <SiteHeader school={school} website={website} context={context} />
          <main>{children}</main>
          <SiteFooter school={school} website={website} settings={settings} />
        </ApplicantAuthProvider>
      </Suspense>
    </div>
  )
}