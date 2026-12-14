import { headers } from "next/headers"
import type { Metadata } from "next"
import Link from "next/link"

import { AppCrumbs } from "@/components/app-crumbs"
import { AuthBannerPanel } from "@/components/auth-banner-panel"
import { AuthBranding } from "@/components/auth-branding"
import { PortalPublicLanding } from "@/components/portal-public-landing"
import { tryGetPublicPortalSite } from "@/lib/portal-public-data"
import { activeSchoolFromHost } from "@/lib/tenant-context"
import { loginForRole } from "@/lib/navigation"
import { JsonLd, schoolOrganizationJsonLd } from "@/lib/seo/json-ld"
import { portalMetadataForPage } from "@/lib/seo/portal-metadata"

const experiences = [
  { role: "teacher" as const, label: "Teacher" },
  { role: "student" as const, label: "Student" },
  { role: "parent" as const, label: "Parent" },
]

export async function generateMetadata(): Promise<Metadata> {
  const site = await tryGetPublicPortalSite()
  if (!site) {
    const host = (await headers()).get("host") ?? ""
    const school = await activeSchoolFromHost(host)
    if (school) {
      return { title: `${school.name} Portal`, description: `Portal for ${school.name}.` }
    }
    return { title: "Portal", description: "School portal sign-in." }
  }
  return portalMetadataForPage(site, "home", "/")
}

export default async function HomePage() {
  const host = (await headers()).get("host") ?? ""
  const site = await tryGetPublicPortalSite()

  if (site) {
    return (
      <>
        <JsonLd data={schoolOrganizationJsonLd(site)} />
        <div className="grid min-h-svh lg:grid-cols-2">
          <div className="flex flex-col gap-4 p-6 md:p-10">
            <AppCrumbs />
            <div className="flex flex-1 items-center justify-center">
              <div className="flex w-full max-w-lg flex-col gap-6">
                <PortalPublicLanding site={site} />
              </div>
            </div>
          </div>
          <AuthBannerPanel bannerUrl={site.school.bannerUrl} schoolName={site.school.name} />
        </div>
      </>
    )
  }

  const school = await activeSchoolFromHost(host)
  const name = school?.name ?? "your school"

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <AppCrumbs />
        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-sm flex-col gap-8">
            <AuthBranding
              logoUrl={school?.logoUrl ?? null}
              welcome={name}
              description="Choose your portal. Teachers, students, and parents sign in with separate entry points."
            />
            <div className="flex flex-col gap-3">
              {experiences.map((experience) => (
                <Link
                  key={experience.role}
                  href={loginForRole(experience.role)}
                  className="flex h-16 w-full items-center justify-center rounded-lg border bg-background text-lg transition-colors hover:bg-muted"
                >
                  <span className="font-medium">{experience.label}</span>
                  <span className="ml-2 text-muted-foreground">Sign in</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
      <AuthBannerPanel bannerUrl={school?.bannerUrl ?? null} schoolName={name} />
    </div>
  )
}