"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

import { PlatformRevenueChart, type PlatformRevenuePoint } from "./platform-revenue-chart"

type AnalyticsData = {
  totals: {
    schools: number
    activeSchools: number
    suspendedSchools: number
    archivedSchools: number
    students: number
    teachers: number
    activeSubscriptions: number
  }
  schools: Array<{
    id: string
    name: string
    schoolCode: string
    status: string
    subscriptionStatus: string
    students: number
    teachers: number
    createdAt: string
  }>
  revenueSeries: PlatformRevenuePoint[]
}

function SummaryCards({ totals }: { totals: AnalyticsData["totals"] }) {
  const cards: Array<[string, string]> = [
    ["Schools", String(totals.schools)],
    ["Active schools", String(totals.activeSchools)],
    ["Students", String(totals.students)],
    ["Teachers", String(totals.teachers)],
    ["Active subscriptions", String(totals.activeSubscriptions)],
    ["Suspended", String(totals.suspendedSchools)],
    ["Archived", String(totals.archivedSchools)],
  ]
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([label, value]) => (
        <Card key={label}>
          <CardHeader>
            <CardTitle className="text-muted-foreground text-sm font-medium">{label}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function PlatformAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      setData(await api<AnalyticsData>("/analytics"))
    } catch (caught) {
      notifyApiFailure(caught, "Platform analytics could not be loaded")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-end">
        <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void load()}>
          <IconRefresh className="size-4" />
          Refresh
        </Button>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index}>
              <CardHeader>
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : data ? (
        <SummaryCards totals={data.totals} />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Enrollment by school</CardTitle>
        </CardHeader>
        <CardContent>
          {loading && !data ? (
            <p className="text-muted-foreground text-sm">Loading schools…</p>
          ) : !data || data.schools.length === 0 ? (
            <p className="text-muted-foreground text-sm">No schools are registered yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Students</TableHead>
                  <TableHead className="text-right">Teachers</TableHead>
                  <TableHead>Subscription</TableHead>
                  <TableHead>Registered</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.schools.map((school) => (
                  <TableRow key={school.id}>
                    <TableCell>
                      <Link
                        href={`/schools/${school.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {school.name}
                      </Link>
                      <p className="text-muted-foreground text-xs">{school.schoolCode}</p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={school.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{school.students}</TableCell>
                    <TableCell className="text-right tabular-nums">{school.teachers}</TableCell>
                    <TableCell className="capitalize">{school.subscriptionStatus.replaceAll("_", " ")}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      {formatDisplayDateTime(school.createdAt).split(",")[0]}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Revenue & per-student rate</CardTitle>
        </CardHeader>
        <CardContent>
          {loading && !data ? (
            <p className="text-muted-foreground text-sm">Loading revenue trends…</p>
          ) : data ? (
            <PlatformRevenueChart series={data.revenueSeries ?? []} />
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}