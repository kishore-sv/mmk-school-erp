"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BackendRequiredBanner } from "@/features/admission-management/backend-required-banner"
import { PortalBuilderProvider, usePortalBuilder } from "@/features/admission-management/portal-builder/portal-builder-context"
import { PortalBuilderSaveBar } from "@/features/admission-management/portal-builder/portal-builder-save-bar"
import {
  PortalBuilderDomainsTab,
  PortalBuilderFormTab,
  PortalBuilderOverviewTab,
  PortalBuilderSettingsTab,
  PortalBuilderWorkflowTab,
} from "@/features/admission-management/portal-builder/portal-builder-tabs"
import Link from "next/link"
import { IconArrowRight } from "@tabler/icons-react"

const BUILDER_TABS = ["overview", "application-form", "admission-workflow", "domains", "settings"] as const
const LEGACY_WEBSITE_TABS = new Set(["templates", "sections", "theme", "seo"])

type BuilderTab = (typeof BUILDER_TABS)[number]

function parseTab(value: string | null): BuilderTab {
  if (value && LEGACY_WEBSITE_TABS.has(value)) {
    return "overview"
  }
  if (value && BUILDER_TABS.includes(value as BuilderTab)) {
    return value as BuilderTab
  }
  return "overview"
}

function BuilderHeader() {
  const { state } = usePortalBuilder()
  if (!state) {
    return null
  }

  return (
    <div>
      <p className="text-lg font-semibold">{state.school.name} admissions portal</p>
      <p className="text-muted-foreground text-sm">Code {state.school.schoolCode}</p>
    </div>
  )
}

function BuilderWorkspace({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))
  const { loading, apiAvailable, state } = usePortalBuilder()

  const setTab = useCallback(
    (next: string) => {
      if (LEGACY_WEBSITE_TABS.has(next)) {
        router.replace(`/admission-management/website?tab=${next === "seo" ? "seo" : "branding"}`, { scroll: false })
        return
      }
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/admission-management/admissions-portal?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  useEffect(() => {
    const current = searchParams.get("tab")
    if (current && LEGACY_WEBSITE_TABS.has(current)) {
      router.replace(`/admission-management/website?tab=${current === "seo" ? "seo" : "branding"}`, { scroll: false })
    }
  }, [router, searchParams])

  if (loading) {
    return <p className="text-muted-foreground text-sm">Loading admissions portal builder…</p>
  }
  if (!apiAvailable) {
    return <BackendRequiredBanner feature="admissions portal builder" />
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          Configure the application form, admission cycles, and domains. Manage the public website under Public website.
        </p>
        <Link className="text-sm underline-offset-4 group hover:underline" href={state?.urls.publicUrl ?? ""} target="_blank">
          View live site <IconArrowRight className="inline-block w-4 h-4 ml-1  group-hover:-rotate-45 transition-transform duration-200" />
        </Link>
      </div>
      <BuilderHeader />
      <PortalBuilderSaveBar />
      <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
        <TabsList className="h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="application-form">Application form</TabsTrigger>
          <TabsTrigger value="admission-workflow">Admission workflow</TabsTrigger>
          <TabsTrigger value="domains">Domains</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-0">
          <PortalBuilderOverviewTab />
        </TabsContent>
        <TabsContent value="application-form" className="mt-0">
          <PortalBuilderFormTab />
        </TabsContent>
        <TabsContent value="admission-workflow" className="mt-0">
          <PortalBuilderWorkflowTab />
        </TabsContent>
        <TabsContent value="domains" className="mt-0">
          <PortalBuilderDomainsTab />
        </TabsContent>
        <TabsContent value="settings" className="mt-0">
          <PortalBuilderSettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export function AdmissionsPortalBuilder({ initialTab }: { initialTab?: string }) {
  return (
    <PortalBuilderProvider>
      <BuilderWorkspace initialTab={initialTab} />
    </PortalBuilderProvider>
  )
}