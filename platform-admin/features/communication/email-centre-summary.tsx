"use client"

import { IconChevronDown, IconChevronUp } from "@tabler/icons-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import type { EmailCentreStats } from "@/lib/email/api"

type Props = {
  stats: EmailCentreStats | null
  onManageSenders: () => void
}

function StatItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  )
}

export function EmailCentreSummary({ stats, onManageSenders }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t pt-3">
      <div className="hidden flex-wrap items-center gap-x-6 gap-y-1 sm:flex">
        <StatItem label="Total sent" value={stats?.total ?? 0} />
        <StatItem label="Delivered" value={stats?.delivered ?? 0} />
        <StatItem label="Pending" value={stats?.pending ?? 0} />
        <StatItem label="Failed" value={stats?.failed ?? 0} />
      </div>

      <Collapsible open={open} onOpenChange={setOpen} className="w-full sm:hidden">
        <CollapsibleTrigger
          render={
            <Button variant="ghost" size="sm" className="h-8 w-full justify-between px-2" />
          }
        >
          <span className="text-muted-foreground text-sm">
            Total {stats?.total ?? 0} · Delivered {stats?.delivered ?? 0} · Pending{" "}
            {stats?.pending ?? 0} · Failed {stats?.failed ?? 0}
          </span>
          {open ? <IconChevronUp className="size-4" /> : <IconChevronDown className="size-4" />}
        </CollapsibleTrigger>
        <CollapsibleContent className="grid grid-cols-2 gap-2 pt-2">
          <StatItem label="Total sent" value={stats?.total ?? 0} />
          <StatItem label="Delivered" value={stats?.delivered ?? 0} />
          <StatItem label="Pending" value={stats?.pending ?? 0} />
          <StatItem label="Failed" value={stats?.failed ?? 0} />
        </CollapsibleContent>
      </Collapsible>

      <Button type="button" variant="outline" size="sm" onClick={onManageSenders}>
        Manage Senders
      </Button>
    </div>
  )
}