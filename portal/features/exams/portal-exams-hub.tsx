"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { PortalExamHallTicketView } from "./portal-exam-hall-ticket-view"
import { PortalExamTimetableView } from "./portal-exam-timetable-view"
import { PortalExamsView } from "./portal-exams-view"

const TABS = ["results", "timetable", "hall-ticket"] as const
type ExamTab = (typeof TABS)[number]

function parseTab(value: string | null): ExamTab {
  if (value && TABS.includes(value as ExamTab)) {
    return value as ExamTab
  }
  return "results"
}

export function PortalExamsHub({
  role,
  title,
  description,
}: {
  role: "student" | "parent"
  title: string
  description: string
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(searchParams.get("tab"))
  const initialExaminationId = searchParams.get("examinationId")

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/${role}/exams?${params.toString()}`, { scroll: false })
    },
    [router, role, searchParams],
  )

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
      <TabsList className="h-auto w-full flex-wrap justify-start">
        <TabsTrigger value="results">Results</TabsTrigger>
        <TabsTrigger value="timetable">Exam timetable</TabsTrigger>
        <TabsTrigger value="hall-ticket">Hall ticket</TabsTrigger>
      </TabsList>
      <TabsContent value="results" className="mt-0">
        <PortalExamsView
          role={role}
          title={title}
          description={description}
          initialExaminationId={initialExaminationId}
        />
      </TabsContent>
      <TabsContent value="timetable" className="mt-0">
        <PortalExamTimetableView role={role} initialExaminationId={initialExaminationId} />
      </TabsContent>
      <TabsContent value="hall-ticket" className="mt-0">
        <PortalExamHallTicketView role={role} initialExaminationId={initialExaminationId} />
      </TabsContent>
    </Tabs>
  )
}