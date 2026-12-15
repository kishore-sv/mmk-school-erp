"use client"

import { useEffect, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { DependencyHealthBadge } from "@/components/dependency-health-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

type SystemHealth = {
  status: "ok" | "degraded"
  checkedAt: string
  dependencies: {
    postgres: string
    storage: string
    redis: string
    email: string
  }
  worker: {
    status: "ready" | "stopped"
    readyAt: string | null
    lastBeatAt: string | null
    emailProvider: string | null
    pushProvider: string | null
  }
}

const dependencyLabels: Record<keyof SystemHealth["dependencies"], string> = {
  postgres: "PostgreSQL",
  storage: "Object storage",
  redis: "Redis (queues)",
  email: "Email delivery",
}

export function PlatformHealthPage() {
  const [data, setData] = useState<SystemHealth | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      setData(await api<SystemHealth>("/monitoring/health"))
    } catch (caught) {
      notifyApiFailure(caught, "System health could not be loaded")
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : data ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Overall status</CardTitle>
              <CardDescription>
                Last checked {formatDisplayDateTime(data.checkedAt)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DependencyHealthBadge value={data.status} />
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(Object.keys(dependencyLabels) as Array<keyof SystemHealth["dependencies"]>).map((key) => (
              <Card key={key}>
                <CardHeader>
                  <CardTitle className="text-base">{dependencyLabels[key]}</CardTitle>
                </CardHeader>
                <CardContent>
                  <DependencyHealthBadge value={data.dependencies[key]} />
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Background worker</CardTitle>
              <CardDescription>
                Email and push job processor ({data.worker.status === "ready" ? "heartbeat active" : "not running"})
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <DependencyHealthBadge value={data.worker.status} />
              {data.worker.status === "ready" ? (
                <dl className="text-muted-foreground grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt>Ready since</dt>
                    <dd className="text-foreground">
                      {data.worker.readyAt ? formatDisplayDateTime(data.worker.readyAt) : "-"}
                    </dd>
                  </div>
                  <div>
                    <dt>Last heartbeat</dt>
                    <dd className="text-foreground">
                      {data.worker.lastBeatAt ? formatDisplayDateTime(data.worker.lastBeatAt) : "-"}
                    </dd>
                  </div>
                  <div>
                    <dt>Email provider</dt>
                    <dd className="text-foreground capitalize">{data.worker.emailProvider ?? "-"}</dd>
                  </div>
                  <div>
                    <dt>Push provider</dt>
                    <dd className="text-foreground capitalize">{data.worker.pushProvider ?? "-"}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-muted-foreground text-sm">
                  No worker heartbeat in Redis. Start the worker process (`bun dev` in `worker/`) so queued email and
                  push jobs can run.
                </p>
              )}
            </CardContent>
          </Card>

          <p className="text-muted-foreground text-sm">
            Redis must respond for email and push workers. PostgreSQL and object storage are required for normal API
            operation.
          </p>
        </>
      ) : null}
    </div>
  )
}