"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BackendRequiredBanner } from "@/features/admission-management/backend-required-banner"
import { PortalBuilderProvider, usePortalBuilder } from "@/features/admission-management/portal-builder/portal-builder-context"
import { PortalBuilderSaveBar } from "@/features/admission-management/portal-builder/portal-builder-save-bar"
import {
  WebsiteAboutTab,
  WebsiteAcademicsTab,
  WebsiteAdmissionsContentTab,
  WebsiteAnnouncementsTab,
  WebsiteBannerTab,
  WebsiteBrandingTab,
  WebsiteContactTab,
  WebsiteFacilitiesTab,
  WebsiteHomepageTab,
  WebsiteNavigationTab,
  WebsiteOverviewTab,
  WebsitePreviewTab,
  WebsiteSeoTab,
} from "@/features/admission-management/website/website-tabs"
import { WebsiteGalleryTab } from "@/features/admission-management/website/website-gallery-tab"
import { WebsiteTestimonialsTab } from "@/features/admission-management/website/website-testimonials-tab"
import { IconArrowRight, IconExternalLink } from "@tabler/icons-react"

const WEBSITE_TABS = [
  "overview",
  "branding",
  "banner",
  "homepage",
  "navigation",
  "about",
  "academics",
  "facilities",
  "gallery",
  "announcements",
  "testimonials",
  "admissions-content",
  "contact",
  "seo",
  "preview",
] as const

type WebsiteTab = (typeof WEBSITE_TABS)[number]

function parseTab(value: string | null): WebsiteTab {
  if (value && WEBSITE_TABS.includes(value as WebsiteTab)) {
    return value as WebsiteTab
  }
  return "overview"
}

function WebsiteHeader() {
  const { state } = usePortalBuilder()
  if (!state) {
    return null
  }
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-lg font-semibold">{state.school.name} public website</p>
        <p className="text-muted-foreground text-sm">Standard school website</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link className="text-sm underline-offset-4 group hover:underline" href={state.urls.publicUrl} target="_blank">
          View live site <IconArrowRight className="inline-block w-4 h-4 ml-1  group-hover:-rotate-45 transition-transform duration-200" />
        </Link>
      </div>
    </div>
  )
}

function WebsiteWorkspace({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))
  const { loading, apiAvailable } = usePortalBuilder()

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/admission-management/website?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  if (loading) {
    return <p className="text-muted-foreground text-sm">Loading website settings…</p>
  }
  if (!apiAvailable) {
    return <BackendRequiredBanner feature="public website management" />
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Manage the public multi-page school website. Use Save and publish to update the live site.
      </p>
      <WebsiteHeader />
      <PortalBuilderSaveBar />
      <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4 px-1 pt-1 sm:px-2">
        <TabsList
          variant="line"
          className="h-auto w-full flex-wrap items-stretch justify-start gap-0.5 rounded-none border-b bg-transparent p-0 pb-px"
        >
          {WEBSITE_TABS.map((value) => (
            <TabsTrigger
              key={value}
              value={value}
              className="shrink-0 rounded-t-md px-3 py-2 hover:bg-muted transition-all ease-in-out capitalize data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none"
            >
              {value.replace(/-/g, " ")}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview" className="mt-0">
          <WebsiteOverviewTab />
        </TabsContent>
        <TabsContent value="branding" className="mt-0">
          <WebsiteBrandingTab />
        </TabsContent>
        <TabsContent value="banner" className="mt-0">
          <WebsiteBannerTab />
        </TabsContent>
        <TabsContent value="homepage" className="mt-0">
          <WebsiteHomepageTab />
        </TabsContent>
        <TabsContent value="navigation" className="mt-0">
          <WebsiteNavigationTab />
        </TabsContent>
        <TabsContent value="about" className="mt-0">
          <WebsiteAboutTab />
        </TabsContent>
        <TabsContent value="academics" className="mt-0">
          <WebsiteAcademicsTab />
        </TabsContent>
        <TabsContent value="facilities" className="mt-0">
          <WebsiteFacilitiesTab />
        </TabsContent>
        <TabsContent value="gallery" className="mt-0">
          <WebsiteGalleryTab />
        </TabsContent>
        <TabsContent value="announcements" className="mt-0">
          <WebsiteAnnouncementsTab />
        </TabsContent>
        <TabsContent value="testimonials" className="mt-0">
          <WebsiteTestimonialsTab />
        </TabsContent>
        <TabsContent value="admissions-content" className="mt-0">
          <WebsiteAdmissionsContentTab />
        </TabsContent>
        <TabsContent value="contact" className="mt-0">
          <WebsiteContactTab />
        </TabsContent>
        <TabsContent value="seo" className="mt-0">
          <WebsiteSeoTab />
        </TabsContent>
        <TabsContent value="preview" className="mt-0">
          <WebsitePreviewTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export function WebsiteManagement({ initialTab }: { initialTab?: string }) {
  return (
    <PortalBuilderProvider>
      <WebsiteWorkspace initialTab={initialTab} />
    </PortalBuilderProvider>
  )
}