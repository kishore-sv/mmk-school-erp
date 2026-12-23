"use client"

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Label,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export const CHART_SHELL_CLASS = "aspect-auto h-[280px] w-full"

export const analyticsChartConfig = {
  newEnrollments: { label: "New enrollments", color: "var(--chart-1)" },
  count: { label: "Count", color: "var(--chart-2)" },
  students: { label: "Students", color: "var(--chart-2)" },
  percentage: { label: "Attendance %", color: "var(--chart-1)" },
  averagePercentage: { label: "Average %", color: "var(--chart-1)" },
  newTeachers: { label: "New teachers", color: "var(--chart-3)" },
  applications: { label: "Applications", color: "var(--chart-2)" },
  active: { label: "Active", color: "var(--chart-1)" },
  transferred: { label: "Transferred", color: "var(--chart-2)" },
  withdrawn: { label: "Withdrawn", color: "var(--chart-3)" },
  completed: { label: "Completed", color: "var(--chart-4)" },
  archived: { label: "Archived", color: "var(--chart-5)" },
  present: { label: "Present", color: "var(--chart-1)" },
  late: { label: "Late", color: "var(--chart-2)" },
  half_day: { label: "Half day", color: "var(--chart-3)" },
  absent: { label: "Absent", color: "var(--chart-4)" },
  leave: { label: "Leave / excused", color: "var(--chart-5)" },
} satisfies ChartConfig

const axisTick = {
  tickLine: false as const,
  axisLine: false as const,
  tickMargin: 8,
}

const axisLabelClass = "fill-muted-foreground text-xs font-medium"

function XAxisTitle({ title }: { title: string }) {
  return (
    <Label value={title} position="insideBottom" offset={-4} className={axisLabelClass} />
  )
}

function YAxisTitle({ title }: { title: string }) {
  return (
    <Label
      value={title}
      angle={-90}
      position="insideLeft"
      style={{ textAnchor: "middle" }}
      className={axisLabelClass}
    />
  )
}

function configLabel(config: ChartConfig, key: string): string | undefined {
  const entry = config[key]
  return entry && "label" in entry ? String(entry.label) : undefined
}

export function AnalyticsLineChart<T extends object>({
  data,
  xKey,
  yKey,
  config = analyticsChartConfig,
  yDomain,
  heightClass = CHART_SHELL_CLASS,
  xTickFormatter,
  tooltipLabelFormatter,
  allowDecimals = false,
  xAxisLabel = "Period",
  yAxisLabel,
}: {
  data: T[]
  xKey: string
  yKey: string
  config?: ChartConfig
  yDomain?: [number, number] | [number, string]
  heightClass?: string
  xTickFormatter?: (value: string) => string
  tooltipLabelFormatter?: (value: string) => string
  allowDecimals?: boolean
  xAxisLabel?: string
  yAxisLabel?: string
}) {
  const stroke = `var(--color-${yKey})`
  const yTitle = yAxisLabel ?? configLabel(config, yKey) ?? "Value"
  return (
    <ChartContainer config={config} className={heightClass}>
      <LineChart
        data={data}
        margin={{ left: 12, right: 12, top: 12, bottom: xAxisLabel ? 28 : 8 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey={xKey}
          {...axisTick}
          tickFormatter={xTickFormatter}
          minTickGap={24}
          height={36}
        >
          {xAxisLabel ? <XAxisTitle title={xAxisLabel} /> : null}
        </XAxis>
        <YAxis {...axisTick} allowDecimals={allowDecimals} domain={yDomain} width={52}>
          {yTitle ? <YAxisTitle title={yTitle} /> : null}
        </YAxis>
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={
                tooltipLabelFormatter
                  ? (value) => tooltipLabelFormatter(String(value))
                  : undefined
              }
            />
          }
        />
        <Line
          type="monotone"
          dataKey={yKey}
          stroke={stroke}
          strokeWidth={2}
          dot={{ fill: stroke, r: 3 }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ChartContainer>
  )
}

export function AnalyticsBarChart<T extends object>({
  data,
  categoryKey,
  valueKey = "count",
  config = analyticsChartConfig,
  heightClass = CHART_SHELL_CLASS,
  yDomain,
  valueLabel,
  allowDecimals = false,
  xAxisLabel = "Category",
  yAxisLabel,
}: {
  data: T[]
  categoryKey: string
  valueKey?: string
  config?: ChartConfig
  heightClass?: string
  yDomain?: [number, number] | [number, string]
  valueLabel?: string
  allowDecimals?: boolean
  xAxisLabel?: string
  yAxisLabel?: string
}) {
  const valueField = valueKey ?? "count"
  const fill = `var(--color-${valueField})`
  const yTitle = yAxisLabel ?? valueLabel ?? configLabel(config, valueField) ?? "Count"
  return (
    <ChartContainer config={config} className={heightClass}>
      <BarChart
        data={data}
        margin={{ left: 12, right: 12, top: 16, bottom: xAxisLabel ? 32 : 16 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey={categoryKey}
          {...axisTick}
          interval={0}
          angle={-20}
          textAnchor="end"
          height={52}
        >
          {xAxisLabel ? <XAxisTitle title={xAxisLabel} /> : null}
        </XAxis>
        <YAxis {...axisTick} allowDecimals={allowDecimals} domain={yDomain} width={52}>
          {yTitle ? <YAxisTitle title={yTitle} /> : null}
        </YAxis>
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey={valueField} fill={fill} radius={[4, 4, 0, 0]} name={valueLabel} maxBarSize={48}>
          <LabelList
            dataKey={valueField}
            position="top"
            className="fill-foreground"
            fontSize={11}
            formatter={(value) => {
              const n = typeof value === "number" ? value : Number(value)
              return valueLabel?.includes("%") ? `${n}%` : n
            }}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

export function AnalyticsHorizontalBarChart<T extends object>({
  data,
  labelKey,
  valueKey = "count",
  config = analyticsChartConfig,
  heightClass = CHART_SHELL_CLASS,
  allowDecimals = false,
  xAxisLabel,
}: {
  data: T[]
  labelKey: string
  valueKey?: string
  config?: ChartConfig
  heightClass?: string
  allowDecimals?: boolean
  xAxisLabel?: string
}) {
  const valueField = valueKey ?? "count"
  const fill = `var(--color-${valueField})`
  const xTitle =
    xAxisLabel ?? configLabel(config, valueField) ?? (allowDecimals ? "Percentage" : "Count")
  return (
    <ChartContainer config={config} className={heightClass}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ left: 8, right: 16, top: 12, bottom: xTitle ? 28 : 8 }}
      >
        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
        <XAxis type="number" {...axisTick} allowDecimals={allowDecimals} height={36}>
          {xTitle ? <XAxisTitle title={xTitle} /> : null}
        </XAxis>
        <YAxis type="category" dataKey={labelKey} {...axisTick} width={112} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey={valueField} fill={fill} radius={[0, 4, 4, 0]} maxBarSize={28} />
      </BarChart>
    </ChartContainer>
  )
}

export function AnalyticsDonutChart({
  data,
  config,
  heightClass = "mx-auto aspect-square max-h-[280px] w-full",
  centerLabel = "Students",
}: {
  data: Array<{ key: string; label: string; value: number }>
  config: ChartConfig
  heightClass?: string
  /** Describes what the slice values represent (shown under the chart). */
  centerLabel?: string
}) {
  const total = data.reduce((sum, row) => sum + row.value, 0)
  return (
    <div className="flex flex-col items-center gap-2">
      <ChartContainer config={config} className={heightClass}>
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="key" />} />
          <ChartLegend content={<ChartLegendContent nameKey="key" />} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="key"
            innerRadius="58%"
            outerRadius="82%"
            strokeWidth={4}
            stroke="var(--background)"
          >
            {data.map((entry) => (
              <Cell key={entry.key} fill={`var(--color-${entry.key})`} />
            ))}
            <Label
              value={String(total)}
              position="center"
              className="fill-foreground text-xl font-semibold"
            />
          </Pie>
        </PieChart>
      </ChartContainer>
      <p className="text-muted-foreground text-center text-xs">
        Slice size = number of {centerLabel.toLowerCase()} (total {total})
      </p>
    </div>
  )
}