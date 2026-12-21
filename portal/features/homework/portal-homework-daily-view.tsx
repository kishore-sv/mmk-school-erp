"use client"

import { useCallback, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { IconChevronLeft, IconChevronRight, IconDownload } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { downloadHomeworkAttachment, fetchDailyHomework } from "@/lib/homework/api"
import { formatDisplayDate, formatDisplayDateLong } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

function shiftDate(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00`)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function dateFromSearchParam(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null
  }
  return value
}

export function PortalHomeworkDailyView({ showChildContext = false }: { showChildContext?: boolean }) {
  const { user, ready } = usePortalSession()
  const searchParams = useSearchParams()
  const [date, setDate] = useState(() => dateFromSearchParam(searchParams.get("date")) ?? todayIso())
  const [loading, setLoading] = useState(true)
  const [payload, setPayload] = useState<Awaited<ReturnType<typeof fetchDailyHomework>> | null>(null)

  const selectedChildId = user?.selectedStudent?.studentId ?? null

  useEffect(() => {
    const fromUrl = dateFromSearchParam(searchParams.get("date"))
    if (fromUrl && fromUrl !== date) {
      setDate(fromUrl)
    }
  }, [searchParams, date])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchDailyHomework(date)
      setPayload(result)
    } catch (error) {
      notifyApiFailure(error, "Homework could not be loaded.")
      setPayload(null)
    } finally {
      setLoading(false)
    }
  }, [date])

  useEffect(() => {
    if (showChildContext) {
      setPayload(null)
    }
  }, [showChildContext, selectedChildId, date])

  useEffect(() => {
    if (!ready || !user) {
      return
    }
    void load()
  }, [load, ready, user, selectedChildId])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="icon" aria-label="Previous day" onClick={() => setDate(shiftDate(date, -1))}>
          <IconChevronLeft className="size-4" />
        </Button>
        <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-auto" />
        <Button type="button" variant="outline" size="icon" aria-label="Next day" onClick={() => setDate(shiftDate(date, 1))}>
          <IconChevronRight className="size-4" />
        </Button>
        <Button type="button" variant="link" className="h-auto px-0" onClick={() => setDate(todayIso())}>
          Today · {formatDisplayDate(todayIso())}
        </Button>
      </div>

      {showChildContext && user?.selectedStudent ? (
        <p className="text-sm text-muted-foreground">
          {user.selectedStudent.displayName}
          {user.selectedStudent.classLabel
            ? ` · ${user.selectedStudent.classLabel}${user.selectedStudent.sectionLabel ? ` ${user.selectedStudent.sectionLabel}` : ""}`
            : ""}
        </p>
      ) : null}

      {loading ? (
        <HomeworkSkeletons />
      ) : !payload || payload.items.length === 0 ? (
        <PortalEmptyState
          title="No homework for this day"
          description="Teachers have not published homework for the selected date."
        />
      ) : (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">{formatDisplayDateLong(payload.date)}</p>
          {payload.items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{item.subjectName}</CardTitle>
                <p className="text-sm text-muted-foreground">{item.teacherName ? `Teacher · ${item.teacherName}` : null}</p>
              </CardHeader>
              <CardContent className="grid gap-2">
                <p className="font-medium">{item.title}</p>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">{item.description}</p>
                {item.attachments.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {item.attachments.map((attachment) => (
                      <Button
                        key={attachment.id}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void downloadHomeworkAttachment(item.id, attachment.id)
                            .then((result) => {
                              window.open(result.url, "_blank", "noopener,noreferrer")
                            })
                            .catch((error) => notifyApiFailure(error, "Attachment could not be downloaded."))
                        }
                      >
                        <IconDownload className="size-4" />
                        {attachment.displayName}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function HomeworkSkeletons() {
  return (
    <div className="grid gap-3">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}