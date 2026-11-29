"use client"

import { useCallback, useEffect, useState } from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { useAcademicScope } from "@/features/examination/use-academic-scope"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { formatInr } from "@/lib/money"
import { notifyApiFailure } from "@/lib/notify"

type FeeSummary = {
  academicYearId: string
  activeAssignments: number
  assignedTotalPaise: number
  concessionTotalPaise: number
  payableTotalPaise: number
  collectedTotalPaise: number
  outstandingPaise: number
  paymentsInPeriod: { count: number; amountPaise: number }
}

export function FeeSummaryTab() {
  const scope = useAcademicScope()
  const [summary, setSummary] = useState<FeeSummary | null>(null)
  const [loading, setLoading] = useState(false)

  const loadSummary = useCallback(async () => {
    if (!scope.academicYearId) {
      setSummary(null)
      return
    }
    setLoading(true)
    try {
      const res = await api<FeeSummary>(`/fees/summary?academicYearId=${scope.academicYearId}`)
      setSummary(res)
    } catch (error) {
      notifyApiFailure(error, "Summary could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [scope.academicYearId])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  const yearLabel = scope.years.find((y) => y.id === scope.academicYearId)

  return (
    <div className="space-y-4">
      <div className="space-y-2 max-w-sm">
        <Label htmlFor="summary-year">Academic year</Label>
        <select
          id="summary-year"
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
          value={scope.academicYearId}
          onChange={(e) => scope.setAcademicYearId(e.target.value)}
        >
          <option value="">Choose academic year</option>
          {scope.years.map((year) => (
            <option key={year.id} value={year.id}>
              {academicYearSelectLabel(year)}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-muted-foreground text-sm">Loading summary...</p>
      ) : !summary || !scope.academicYearId ? (
        <p className="text-muted-foreground text-sm">Choose an academic year to see collection totals.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SummaryCard
            title="Active assignments"
            value={String(summary.activeAssignments)}
            hint={yearLabel ? academicYearSelectLabel(yearLabel) : ""}
          />
          <SummaryCard title="Assigned total" value={formatInr(summary.assignedTotalPaise)} />
          <SummaryCard title="Concessions" value={formatInr(summary.concessionTotalPaise)} />
          <SummaryCard title="Payable total" value={formatInr(summary.payableTotalPaise)} />
          <SummaryCard title="Collected" value={formatInr(summary.collectedTotalPaise)} />
          <SummaryCard title="Outstanding" value={formatInr(summary.outstandingPaise)} highlight />
          <SummaryCard
            title="Successful payments (period)"
            value={`${summary.paymentsInPeriod.count} · ${formatInr(summary.paymentsInPeriod.amountPaise)}`}
          />
        </div>
      )}
    </div>
  )
}

function SummaryCard({
  title,
  value,
  hint,
  highlight,
}: {
  title: string
  value: string
  hint?: string
  highlight?: boolean
}) {
  return (
    <Card className={highlight ? "border-primary/40" : undefined}>
      <CardHeader className="pb-2">
        <CardTitle className="text-muted-foreground text-sm font-normal">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        {hint ? <p className="text-muted-foreground mt-1 text-xs">{hint}</p> : null}
      </CardContent>
    </Card>
  )
}