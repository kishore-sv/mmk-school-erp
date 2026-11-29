"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { FeeDuesTab } from "./fee-dues-tab"
import { FeePaymentsTab } from "./fee-payments-tab"
import { FeeSummaryTab } from "./fee-summary-tab"
import { PaymentProvidersTab } from "./payment-providers-tab"

const TAB_VALUES = ["dues", "payments", "providers", "summary"] as const
type FeeCollectionsTabId = (typeof TAB_VALUES)[number]

function parseTab(value: string | null | undefined): FeeCollectionsTabId {
  if (value && TAB_VALUES.includes(value as FeeCollectionsTabId)) {
    return value as FeeCollectionsTabId
  }
  return "dues"
}

export function FeeCollectionsShell({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/fee-management/collections?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
      <TabsList className="h-auto w-full flex-wrap justify-start">
        <TabsTrigger value="dues">Student dues</TabsTrigger>
        <TabsTrigger value="payments">Payments &amp; transactions</TabsTrigger>
        <TabsTrigger value="providers">Payment providers</TabsTrigger>
        <TabsTrigger value="summary">Collection summary</TabsTrigger>
      </TabsList>
      <TabsContent value="dues" className="mt-0">
        <FeeDuesTab />
      </TabsContent>
      <TabsContent value="payments" className="mt-0">
        <FeePaymentsTab />
      </TabsContent>
      <TabsContent value="providers" className="mt-0">
        <PaymentProvidersTab />
      </TabsContent>
      <TabsContent value="summary" className="mt-0">
        <FeeSummaryTab />
      </TabsContent>
    </Tabs>
  )
}