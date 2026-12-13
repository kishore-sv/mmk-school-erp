"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BackendRequiredBanner } from "@/features/admission-management/backend-required-banner"
import { PortalBuilderProvider, usePortalBuilder } from "@/features/admission-management/portal-builder/portal-builder-context"
import {
  PortalBuilderDomainsTab,
  PortalBuilderFormTab,
  PortalBuilderOverviewTab,
  PortalBuilderSectionsTab,
  PortalBuilderSeoTab,
  PortalBuilderSettingsTab,
  PortalBuilderTemplatesTab,
  PortalBuilderThemeTab,
  PortalBuilderWorkflowTab,
} from "@/features/admission-management/portal-builder/portal-builder-tabs"

const BUILDER_TABS = [
  "overview",
  "templates",
  "sections",
  "theme",
  "application-form",
  "admission-workflow",
  "domains",
  "seo",
  "settings",
] as const

type BuilderTab = (typeof BUILDER_TABS)[number]

function parseTab(value: string | null): BuilderTab {
  if (value && BUILDER_TABS.includes(value as BuilderTab)) {
    return value as BuilderTab
  }
  return "overview"
}

function BuilderHeader() {
  const { state, saveState } = usePortalBuilder()
  if (!state) {
    return null
  }
  const saveLabel =
    saveState === "saving" ? "Saving…" : saveState === "saved" ? "Draft saved" : saveState === "error" ? "Save failed" : "Autosave on edit"

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-lg font-semibold">{state.school.name} admissions portal</p>
        <p className="text-muted-foreground text-sm">
          Code {state.school.schoolCode} · {saveLabel}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {state.publication.hasUnpublishedChanges ? <Badge variant="secondary">Draft changes</Badge> : null}
        {state.publication.hasPublished ? <Badge variant="outline">Published v{state.publication.publicationVersion}</Badge> : <Badge variant="outline">Never published</Badge>}
      </div>
    </div>
  )
}

function BuilderWorkspace({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))
  const { loading, apiAvailable } = usePortalBuilder()

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/admission-management/admissions-portal?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  if (loading) {
    return <p className="text-muted-foreground text-sm">Loading admissions portal builder…</p>
  }
  if (!apiAvailable) {
    return <BackendRequiredBanner feature="admissions portal builder" />
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Design the public admissions website, application form, admission cycles, and domains here. Edits save to the draft until you publish.
      </p>
      <BuilderHeader />
      <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
        <TabsList className="h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="sections">Sections</TabsTrigger>
          <TabsTrigger value="theme">Theme</TabsTrigger>
          <TabsTrigger value="application-form">Application form</TabsTrigger>
          <TabsTrigger value="admission-workflow">Admission workflow</TabsTrigger>
          <TabsTrigger value="domains">Domains</TabsTrigger>
          <TabsTrigger value="seo">SEO</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-0">
          <PortalBuilderOverviewTab />
        </TabsContent>
        <TabsContent value="templates" className="mt-0">
          <PortalBuilderTemplatesTab />
        </TabsContent>
        <TabsContent value="sections" className="mt-0">
          <PortalBuilderSectionsTab />
        </TabsContent>
        <TabsContent value="theme" className="mt-0">
          <PortalBuilderThemeTab />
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
        <TabsContent value="seo" className="mt-0">
          <PortalBuilderSeoTab />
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