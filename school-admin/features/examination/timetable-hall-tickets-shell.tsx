"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { ExamHallTicketsTab } from "./exam-hall-tickets-tab"
import { ExamTimetableTab } from "./exam-timetable-tab"

const TAB_VALUES = ["timetable", "hall-tickets"] as const
type TimetableHallTicketsTab = (typeof TAB_VALUES)[number]

function parseTab(value: string | null | undefined): TimetableHallTicketsTab {
  if (value && TAB_VALUES.includes(value as TimetableHallTicketsTab)) {
    return value as TimetableHallTicketsTab
  }
  return "timetable"
}

export function TimetableHallTicketsShell({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/examination-assessment/timetable-hall-tickets?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
      <TabsList className="h-auto w-full flex-wrap justify-start">
        <TabsTrigger value="timetable">Exam Timetable</TabsTrigger>
        <TabsTrigger value="hall-tickets">Hall Tickets</TabsTrigger>
      </TabsList>
      <TabsContent value="timetable" className="mt-0">
        <ExamTimetableTab />
      </TabsContent>
      <TabsContent value="hall-tickets" className="mt-0">
        <ExamHallTicketsTab />
      </TabsContent>
    </Tabs>
  )
}