"use client"

import { useMemo, useState } from "react"
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export type PlatformRevenuePoint = {
  period: string
  billableStudents: number
  monthlyRevenue: number
  avgPerStudentRate: number
}

const chartConfig = {
  monthlyRevenue: { label: "Revenue (INR / mo)", color: "var(--chart-1)" },
  avgPerStudentRate: { label: "Avg per-student rate", color: "var(--chart-2)" },
  billableStudents: { label: "Billable students", color: "var(--chart-3)" },
} satisfies ChartConfig

const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
})

const inrPreciseFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
})

function formatPeriodLabel(period: string): string {
  const [year, month] = period.split("-")
  const monthIndex = Number(month) - 1
  if (!year || monthIndex < 0 || monthIndex > 11) {
    return period
  }
  return `${MONTH_LABELS[monthIndex]!.slice(0, 3)} ${year}`
}

type ChartRow = {
  key: string
  label: string
  monthlyRevenue: number
  avgPerStudentRate: number
  billableStudents: number
}

export function PlatformRevenueChart({ series }: { series: PlatformRevenuePoint[] }) {
  const years = useMemo(() => {
    const set = new Set(series.map((point) => point.period.slice(0, 4)))
    return Array.from(set).sort((a, b) => Number(b) - Number(a))
  }, [series])

  const defaultYear = years[0] ?? "all"

  const [view, setView] = useState<"month" | "year">("month")
  const [year, setYear] = useState<string>(defaultYear)
  const [month, setMonth] = useState<string>("all")

  const effectiveYear = year === "all" && years[0] ? years[0] : year

  const revenueMetricLabel =
    view === "year" ? "Revenue (INR / yr)" : "Revenue (INR / mo)"

  const chartConfigForView = useMemo(
    () =>
      ({
        ...chartConfig,
        monthlyRevenue: { ...chartConfig.monthlyRevenue, label: revenueMetricLabel },
      }) satisfies ChartConfig,
    [revenueMetricLabel],
  )

  const chartData = useMemo((): ChartRow[] => {
    if (series.length === 0) {
      return []
    }

    if (view === "month") {
      const scoped =
        effectiveYear === "all"
          ? series
          : series.filter((point) => point.period.startsWith(`${effectiveYear}-`))

      const filtered =
        month === "all"
          ? scoped
          : scoped.filter((point) => point.period.endsWith(`-${month.padStart(2, "0")}`))

      return filtered.map((point) => ({
        key: point.period,
        label: formatPeriodLabel(point.period),
        monthlyRevenue: point.monthlyRevenue,
        avgPerStudentRate: point.avgPerStudentRate,
        billableStudents: point.billableStudents,
      }))
    }

    const byYear = new Map<
      string,
      { revenue: number; students: number; rateWeighted: number; months: number }
    >()

    for (const point of series) {
      const y = point.period.slice(0, 4)
      const bucket = byYear.get(y) ?? { revenue: 0, students: 0, rateWeighted: 0, months: 0 }
      bucket.revenue += point.monthlyRevenue
      bucket.students += point.billableStudents
      bucket.rateWeighted += point.avgPerStudentRate * point.billableStudents
      bucket.months += 1
      byYear.set(y, bucket)
    }

    return Array.from(byYear.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([y, bucket]) => ({
        key: y,
        label: y,
        monthlyRevenue: Math.round(bucket.revenue * 100) / 100,
        billableStudents: bucket.months > 0 ? Math.round(bucket.students / bucket.months) : 0,
        avgPerStudentRate:
          bucket.students > 0 ? Math.round((bucket.rateWeighted / bucket.students) * 100) / 100 : 0,
      }))
  }, [series, view, effectiveYear, month])

  if (series.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Revenue trends appear once schools have active subscriptions and enrolled students.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="grid gap-2">
          <Label htmlFor="revenue-view">View</Label>
          <Select
            value={view}
            onValueChange={(value) => {
              if (value === "month" || value === "year") {
                setView(value)
              }
            }}
          >
            <SelectTrigger id="revenue-view" className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="month">By month</SelectItem>
              <SelectItem value="year">By year</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {view === "month" ? (
          <>
            <div className="grid gap-2">
              <Label htmlFor="revenue-year">Year</Label>
              <Select
                value={effectiveYear}
                onValueChange={(value) => {
                  if (value) {
                    setYear(value)
                  }
                }}
              >
                <SelectTrigger id="revenue-year" className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All years</SelectItem>
                  {years.map((y) => (
                    <SelectItem key={y} value={y}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="revenue-month">Month</Label>
              <Select
                value={month}
                onValueChange={(value) => {
                  if (value) {
                    setMonth(value)
                  }
                }}
              >
                <SelectTrigger id="revenue-month" className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All months</SelectItem>
                  {MONTH_LABELS.map((name, index) => (
                    <SelectItem key={name} value={String(index + 1)}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        ) : null}
      </div>

      {chartData.length === 0 ? (
        <p className="text-muted-foreground text-sm">No data for the selected filters.</p>
      ) : (
        <ChartContainer config={chartConfigForView} className="aspect-auto h-[320px] w-full">
          <ComposedChart
            data={chartData}
            margin={{ top: 12, right: 12, bottom: 8, left: 8 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={24}
            />
            <YAxis
              yAxisId="revenue"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value: number) =>
                value >= 100_000 ? `${Math.round(value / 1000)}k` : String(value)
              }
            />
            <YAxis
              yAxisId="rate"
              orientation="right"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value: number) => inrPreciseFormatter.format(value)}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as ChartRow | undefined
                    return row?.label ?? ""
                  }}
                  formatter={(value, name) => {
                    if (name === "monthlyRevenue") {
                      return inrFormatter.format(Number(value))
                    }
                    if (name === "avgPerStudentRate") {
                      return inrPreciseFormatter.format(Number(value))
                    }
                    return String(value)
                  }}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar
              yAxisId="revenue"
              dataKey="monthlyRevenue"
              fill="var(--color-monthlyRevenue)"
              radius={[4, 4, 0, 0]}
              maxBarSize={48}
            />
            <Line
              yAxisId="rate"
              type="monotone"
              dataKey="avgPerStudentRate"
              stroke="var(--color-avgPerStudentRate)"
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--color-avgPerStudentRate)" }}
            />
          </ComposedChart>
        </ChartContainer>
      )}

      <p className="text-muted-foreground text-xs">
        Estimated monthly platform revenue from active subscriptions: billable students × per-student
        rate (normalized to a monthly amount). Rates reflect each school&apos;s commercial terms.
      </p>
    </div>
  )
}