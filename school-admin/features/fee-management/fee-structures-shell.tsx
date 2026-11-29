"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { FeeAssignmentsTab } from "./fee-assignments-tab"
import { FeeHeadsTab } from "./fee-heads-tab"
import { FeeStructuresTab } from "./fee-structures-tab"

const TAB_VALUES = ["heads", "structures", "assignments"] as const
type FeeStructuresTabId = (typeof TAB_VALUES)[number]

function parseTab(value: string | null | undefined): FeeStructuresTabId {
  if (value && TAB_VALUES.includes(value as FeeStructuresTabId)) {
    return value as FeeStructuresTabId
  }
  return "heads"
}

export function FeeStructuresShell({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/fee-management/structures?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
      <TabsList className="h-auto w-full flex-wrap justify-start">
        <TabsTrigger value="heads">Fee heads</TabsTrigger>
        <TabsTrigger value="structures">Class structures</TabsTrigger>
        <TabsTrigger value="assignments">Student fee assignments</TabsTrigger>
      </TabsList>
      <TabsContent value="heads" className="mt-0">
        <FeeHeadsTab />
      </TabsContent>
      <TabsContent value="structures" className="mt-0">
        <FeeStructuresTab />
      </TabsContent>
      <TabsContent value="assignments" className="mt-0">
        <FeeAssignmentsTab />
      </TabsContent>
    </Tabs>
  )
}