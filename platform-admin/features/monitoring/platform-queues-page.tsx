"use client"

import { useEffect, useMemo, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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

type QueueMonitoring = {
  checkedAt: string
  postgres: {
    email: Record<string, number>
    push: Record<string, number>
    notificationOutbox: Record<string, number>
  }
  redis: {
    available: boolean
    email: { ready: number; dead: number }
    push: { ready: number; processing: number; dead: number }
    checkedAt: string
  }
  recentFailures: Array<{
    id: string
    kind: string
    jobType: string | null
    status: string
    lastError: string | null
    updatedAt: string
  }>
}

function StatusCountTable({ title, counts }: { title: string; counts: Record<string, number> }) {
  const rows = useMemo(
  () =>
      Object.entries(counts).sort(([left], [right]) => left.localeCompare(right)),
    [counts],
  )
  const total = rows.reduce((sum, [, count]) => sum + count, 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{total} job{total === 1 ? "" : "s"} in PostgreSQL</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">No rows recorded.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Count</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(([status, count]) => (
                <TableRow key={status}>
                  <TableCell>
                    <StatusBadge value={status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

export function PlatformQueuesPage() {
  const [data, setData] = useState<QueueMonitoring | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      setData(await api<QueueMonitoring>("/monitoring/queues"))
    } catch (caught) {
      notifyApiFailure(caught, "Queue monitoring could not be loaded")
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
        <SkeletonGrid />
      ) : data ? (
        <>
          <p className="text-muted-foreground text-sm">
            Snapshot at {formatDisplayDateTime(data.checkedAt)}. PostgreSQL holds durable job state; Redis sorted sets
            hold work ready for the worker.
          </p>

          <div className="grid gap-4 lg:grid-cols-3">
            <StatusCountTable title="Email jobs" counts={data.postgres.email} />
            <StatusCountTable title="Push delivery jobs" counts={data.postgres.push} />
            <StatusCountTable title="Notification outbox" counts={data.postgres.notificationOutbox} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Redis email queue</CardTitle>
                <CardDescription>
                  {data.redis.available
                    ? `Checked ${formatDisplayDateTime(data.redis.checkedAt)}`
                    : "Redis metrics unavailable"}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Ready</p>
                  <p className="text-2xl font-semibold tabular-nums">{data.redis.email.ready}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Dead letter</p>
                  <p className="text-2xl font-semibold tabular-nums">{data.redis.email.dead}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Redis push queue</CardTitle>
                <CardDescription>Keys mmk:push:ready, processing, dead</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Ready</p>
                  <p className="text-2xl font-semibold tabular-nums">{data.redis.push.ready}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Processing</p>
                  <p className="text-2xl font-semibold tabular-nums">{data.redis.push.processing}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Dead letter</p>
                  <p className="text-2xl font-semibold tabular-nums">{data.redis.push.dead}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent failures</CardTitle>
              <CardDescription>Latest failed or dead email and push jobs</CardDescription>
            </CardHeader>
            <CardContent>
              {data.recentFailures.length === 0 ? (
                <ListEmptyState message="No failed or dead jobs." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kind</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Error</TableHead>
                      <TableHead>Updated</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recentFailures.map((row) => (
                      <TableRow key={`${row.kind}-${row.id}`}>
                        <TableCell className="capitalize">{row.kind}</TableCell>
                        <TableCell>{row.jobType ?? "—"}</TableCell>
                        <TableCell>
                          <StatusBadge value={row.status} />
                        </TableCell>
                        <TableCell className="max-w-xs truncate" title={row.lastError ?? undefined}>
                          {row.lastError ?? "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground whitespace-nowrap">
                          {formatDisplayDateTime(row.updatedAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}

function SkeletonGrid() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <Skeleton key={index} className="h-48 rounded-xl" />
      ))}
    </div>
  )
}