"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { ExamStructuresTab } from "./exam-structures-tab"
import { ExaminationsTab } from "./examinations-tab"
import { MarksReviewTab } from "./marks-review-tab"
import { PublishedResultsTab } from "./published-results-tab"

const TAB_VALUES = ["structures", "examinations", "marks", "published"] as const
type ExaminationTab = (typeof TAB_VALUES)[number]

function parseTab(value: string | null | undefined): ExaminationTab {
  if (value && TAB_VALUES.includes(value as ExaminationTab)) {
    return value as ExaminationTab
  }
  return "structures"
}

export function ExaminationsShell({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/examination-assessment/examinations?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
      <TabsList className="h-auto w-full flex-wrap justify-start">
        <TabsTrigger value="structures">Exam structures</TabsTrigger>
        <TabsTrigger value="examinations">Examinations</TabsTrigger>
        <TabsTrigger value="marks">Marks entry &amp; review</TabsTrigger>
        <TabsTrigger value="published">Published results</TabsTrigger>
      </TabsList>
      <TabsContent value="structures" className="mt-0">
        <ExamStructuresTab />
      </TabsContent>
      <TabsContent value="examinations" className="mt-0">
        <ExaminationsTab />
      </TabsContent>
      <TabsContent value="marks" className="mt-0">
        <MarksReviewTab />
      </TabsContent>
      <TabsContent value="published" className="mt-0">
        <PublishedResultsTab />
      </TabsContent>
    </Tabs>
  )
}