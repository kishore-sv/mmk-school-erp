"use client"

import Link from "next/link"
import { useState } from "react"

import { useFeatureEntitlements } from "@/components/feature-entitlements-provider"
import { ListEmptyState } from "@/components/list-empty-state"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "cn"
import {
  IconArrowUpRight,
  IconFileTypeCsv,
  IconFileTypePdf,
  IconFileSpreadsheet,
} from "@tabler/icons-react"

import {
  AVAILABILITY_LABELS,
  EXPORT_FORMAT_LABELS,
  REPORT_CATALOGUE,
  REPORT_CATEGORIES,
  type ReportAvailability,
  type ReportExportFormat,
} from "./report-catalogue-data"

const TAB_ALL = "all"

function ExportFormatChips({ formats }: { formats: ReportExportFormat[] }) {
  if (formats.length === 0) {
    return <span className="text-muted-foreground text-xs">-</span>
  }
  return (
    <div className="flex flex-wrap gap-1">
      {formats.map((format) => (
        <Badge key={format} variant="secondary" className="gap-1 font-normal">
          {format === "csv" ? (
            <IconFileTypeCsv className="size-3.5 opacity-70" aria-hidden />
          ) : format === "pdf" ? (
            <IconFileTypePdf className="size-3.5 opacity-70" aria-hidden />
          ) : (
            <IconFileSpreadsheet className="size-3.5 opacity-70" aria-hidden />
          )}
          {EXPORT_FORMAT_LABELS[format]}
        </Badge>
      ))}
    </div>
  )
}

function availabilityBadgeClass(availability: ReportAvailability) {
  switch (availability) {
    case "on_screen":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
    case "export_next":
      return "border-amber-500/30 bg-amber-500/10 text-amber-950 dark:text-amber-100"
    case "planned":
      return "border-muted-foreground/25 bg-muted text-muted-foreground"
  }
}

export function ReportCatalogue() {
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState(TAB_ALL)
  const { isRouteEnabled } = useFeatureEntitlements()

  // Only list reports for modules this school has.
  const reports = REPORT_CATALOGUE.filter(
    (r) => !r.sourceHref || isRouteEnabled(r.sourceHref.split("?")[0] ?? r.sourceHref),
  )
  const categories = REPORT_CATEGORIES.filter((cat) => reports.some((r) => r.categoryKey === cat.key))

  const counts = {
    total: reports.length,
    onScreen: reports.filter((r) => r.availability === "on_screen").length,
    exportNext: reports.filter((r) => r.availability === "export_next").length,
    planned: reports.filter((r) => r.availability === "planned").length,
  }

  const q = search.trim().toLowerCase()
  const filtered = reports.filter((entry) => {
    if (category !== TAB_ALL && entry.categoryKey !== category) {
      return false
    }
    if (!q) {
      return true
    }
    const haystack = [
      entry.name,
      entry.description,
      ...entry.audiences,
      ...entry.filters,
      REPORT_CATEGORIES.find((c) => c.key === entry.categoryKey)?.title ?? "",
    ]
      .join(" ")
      .toLowerCase()
    return haystack.includes(q)
  })

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Card className="border-dashed bg-muted/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">How to use this catalogue</CardTitle>
          <CardDescription className="text-sm leading-relaxed">
            Each row describes a report school administrators commonly need-what it is for, who uses it, which filters
            apply, and which file formats will be supported when export ships. Reports respect the same module
            permissions as the source screens. Exports will use the active academic year and your filter choices unless
            noted otherwise.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-4">
          <p>
            <span className="font-medium">{counts.total}</span>
            <span className="text-muted-foreground"> reports listed</span>
          </p>
          <p>
            <span className="font-medium text-emerald-800 dark:text-emerald-200">{counts.onScreen}</span>
            <span className="text-muted-foreground"> viewable in modules today</span>
          </p>
          <p>
            <span className="font-medium text-amber-900 dark:text-amber-200">{counts.exportNext}</span>
            <span className="text-muted-foreground"> queued for export</span>
          </p>
          <p>
            <span className="font-medium">{counts.planned}</span>
            <span className="text-muted-foreground"> planned with upcoming modules</span>
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full max-w-md space-y-2">
          <Label htmlFor="report-search">Search reports</Label>
          <Input
            id="report-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, filter, audience, or category…"
          />
        </div>
        <div className="text-muted-foreground flex flex-wrap gap-3 text-xs">
          {(
            Object.entries(AVAILABILITY_LABELS) as [ReportAvailability, (typeof AVAILABILITY_LABELS)[ReportAvailability]][]
          ).map(([key, meta]) => (
            <span key={key} className="flex items-center gap-1.5">
              <Badge variant="outline" className={cn("font-normal", availabilityBadgeClass(key))}>
                {meta.label}
              </Badge>
              <span className="hidden max-w-[12rem] lg:inline">{meta.description}</span>
            </span>
          ))}
        </div>
      </div>

      <Tabs value={category} onValueChange={setCategory} className="min-w-0 gap-4">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 [&_[data-slot=tabs-trigger]]:md:h-auto [&_[data-slot=tabs-trigger]]:md:flex-none">
          <TabsTrigger value={TAB_ALL}>All ({reports.length})</TabsTrigger>
          {categories.map((cat) => {
            const n = reports.filter((r) => r.categoryKey === cat.key).length
            return (
              <TabsTrigger key={cat.key} value={cat.key}>
                {cat.title} ({n})
              </TabsTrigger>
            )
          })}
        </TabsList>

        <TabsContent value={category} className="min-w-0">
          {category !== TAB_ALL ? (
            <p className="text-muted-foreground mb-3 text-sm">
              {REPORT_CATEGORIES.find((c) => c.key === category)?.description}
            </p>
          ) : null}

          {filtered.length === 0 ? (
            <ListEmptyState
              title="No reports match"
              description="Try another category or clear the search box."
              className="rounded-lg border border-dashed"
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[12rem]">Report</TableHead>
                    <TableHead className="min-w-[9rem]">Typical filters</TableHead>
                    <TableHead className="min-w-[7rem]">Planned export</TableHead>
                    <TableHead className="min-w-[8rem]">Status</TableHead>
                    <TableHead className="min-w-[7rem] text-right">Source</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((entry) => {
                    const availability = AVAILABILITY_LABELS[entry.availability]
                    return (
                      <TableRow key={entry.id}>
                        <TableCell className="align-top">
                          <p className="font-medium leading-snug">{entry.name}</p>
                          <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{entry.description}</p>
                          <p className="text-muted-foreground mt-2 text-xs">
                            <span className="text-foreground/80 font-medium">Audience: </span>
                            {entry.audiences.join(" · ")}
                          </p>
                        </TableCell>
                        <TableCell className="align-top text-xs leading-relaxed">
                          <ul className="list-inside list-disc space-y-0.5">
                            {entry.filters.map((filter) => (
                              <li key={filter}>{filter}</li>
                            ))}
                          </ul>
                        </TableCell>
                        <TableCell className="align-top">
                          <ExportFormatChips formats={entry.exports} />
                        </TableCell>
                        <TableCell className="align-top">
                          <Badge
                            variant="outline"
                            className={cn("font-normal", availabilityBadgeClass(entry.availability))}
                          >
                            {availability.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="align-top text-right">
                          {entry.sourceHref ? (
                            <Link
                              href={entry.sourceHref}
                              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "inline-flex gap-1")}
                            >
                              {entry.sourceLabel ?? "Open"}
                              <IconArrowUpRight className="size-3.5" aria-hidden />
                            </Link>
                          ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}