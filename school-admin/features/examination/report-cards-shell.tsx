"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { ClassResultsTab } from "./class-results-tab"
import { ReportCardSettingsTab } from "./report-card-settings-tab"
import { StudentReportCardsTab } from "./student-report-cards-tab"

const TAB_VALUES = ["student", "class", "settings"] as const
type ReportCardTab = (typeof TAB_VALUES)[number]

function parseTab(value: string | null | undefined): ReportCardTab {
  if (value && TAB_VALUES.includes(value as ReportCardTab)) {
    return value as ReportCardTab
  }
  return "student"
}

export function ReportCardsShell({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/examination-assessment/report-cards?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
      <TabsList className="h-auto w-full flex-wrap justify-start">
        <TabsTrigger value="student">Student report cards</TabsTrigger>
        <TabsTrigger value="class">Class results</TabsTrigger>
        <TabsTrigger value="settings">Report card settings</TabsTrigger>
      </TabsList>
      <TabsContent value="student" className="mt-0">
        <StudentReportCardsTab />
      </TabsContent>
      <TabsContent value="class" className="mt-0">
        <ClassResultsTab />
      </TabsContent>
      <TabsContent value="settings" className="mt-0">
        <ReportCardSettingsTab />
      </TabsContent>
    </Tabs>
  )
}