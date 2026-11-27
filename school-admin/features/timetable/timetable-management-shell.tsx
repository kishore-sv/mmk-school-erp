"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PeriodsManager } from "./periods-manager"
import { TimetableBoard } from "./timetable-board"

const TAB_VALUES = ["section", "teacher", "periods"] as const
type TimetableTab = (typeof TAB_VALUES)[number]

function parseTab(value: string | null): TimetableTab {
  if (value && TAB_VALUES.includes(value as TimetableTab)) {
    return value as TimetableTab
  }
  return "section"
}

export function TimetableManagementShell({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const rawTab = initialTab ?? searchParams.get("tab")
  const tab = parseTab(rawTab)
  const [structureVersion, setStructureVersion] = useState(0)

  useEffect(() => {
    if (rawTab === "rooms") {
      router.replace("/timetable-management/rooms")
    }
  }, [rawTab, router])

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/timetable-management?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  useEffect(() => {
    if (tab === "section" || tab === "teacher") {
      setStructureVersion((value) => value + 1)
    }
  }, [tab])

  const bumpStructure = useCallback(() => {
    setStructureVersion((value) => value + 1)
  }, [])

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
      <TabsList className="h-auto flex-wrap">
        <TabsTrigger value="section">By section</TabsTrigger>
        <TabsTrigger value="teacher">By teacher</TabsTrigger>
        <TabsTrigger value="periods">Periods</TabsTrigger>
      </TabsList>
      <TabsContent value="section" className="mt-0">
        <TimetableBoard initialView="section" structureVersion={structureVersion} />
      </TabsContent>
      <TabsContent value="teacher" className="mt-0">
        <TimetableBoard initialView="teacher" structureVersion={structureVersion} />
      </TabsContent>
      <TabsContent value="periods" className="mt-0">
        <PeriodsManager onStructureChange={bumpStructure} />
      </TabsContent>
    </Tabs>
  )
}