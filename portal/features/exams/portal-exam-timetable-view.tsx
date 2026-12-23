"use client"

import { useCallback, useEffect, useState } from "react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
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
import type { PortalExamTimetableDetail, PortalExamTimetableList } from "@/features/exams/exams-types"
import { portalApi } from "@/lib/api"
import { downloadPortalPdf } from "@/lib/download-portal-pdf"
import { formatDisplayDate } from "@/lib/format-display-date"
import { formatTime12h } from "@/lib/time"
import { notifyApiFailure } from "@/lib/notify"

export function PortalExamTimetableView({
  role,
  initialExaminationId,
}: {
  role: "student" | "parent"
  initialExaminationId?: string | null
}) {
  const { user, ready } = usePortalSession()
  const [list, setList] = useState<PortalExamTimetableList | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<PortalExamTimetableDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)

  const loadList = useCallback(async () => {
    setLoading(true)
    try {
      const result = await portalApi<PortalExamTimetableList>("/exams/timetables")
      setList(result)
      const preferred = initialExaminationId?.trim() || null
      setSelectedId((current) => {
        const candidate = preferred || current
        if (candidate && result.items.some((item) => item.examinationId === candidate)) {
          return candidate
        }
        return result.items[0]?.examinationId ?? null
      })
    } catch (error) {
      notifyApiFailure(error, "Exam timetables could not be loaded")
      setList(null)
    } finally {
      setLoading(false)
    }
  }, [initialExaminationId])

  const loadDetail = useCallback(async (examinationId: string) => {
    setDetailLoading(true)
    try {
      const result = await portalApi<PortalExamTimetableDetail>(
        `/exams/timetable?examinationId=${encodeURIComponent(examinationId)}`,
      )
      setDetail(result)
    } catch (error) {
      notifyApiFailure(error, "Timetable could not be loaded")
      setDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!ready || !user) {
      return
    }
    void loadList()
  }, [loadList, ready, user, user?.selectedStudent?.studentId])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    void loadDetail(selectedId)
  }, [loadDetail, selectedId])

  if (!ready || loading) {
    return <Skeleton className="h-64 w-full" />
  }

  if (!list || list.items.length === 0) {
    return (
      <PortalEmptyState
        title="No published timetable"
        description="When the school publishes an exam timetable for your class, it will appear here."
      />
    )
  }

  return (
    <div className="space-y-4">
      {role === "parent" && list.contextLabel ? (
        <p className="text-muted-foreground text-sm">{list.contextLabel}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {list.items.map((item) => (
          <Button
            key={item.examinationId}
            type="button"
            size="sm"
            variant={selectedId === item.examinationId ? "secondary" : "outline"}
            onClick={() => setSelectedId(item.examinationId)}
          >
            {item.examinationName}
          </Button>
        ))}
      </div>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">{detail?.examinationId ? list.items.find((i) => i.examinationId === selectedId)?.examinationName : "Timetable"}</CardTitle>
            {detail ? (
              <CardDescription>
                Published {formatDisplayDate(detail.publishedAt.slice(0, 10))}
              </CardDescription>
            ) : null}
          </div>
          {selectedId ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                void downloadPortalPdf(
                  `/api/v1/school/portal/exams/timetable/pdf?examinationId=${encodeURIComponent(selectedId)}`,
                  "exam-timetable.pdf",
                ).catch((error) => notifyApiFailure(error, "PDF could not be downloaded"))
              }
            >
              Download PDF
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {detailLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : !detail ? (
            <PortalEmptyState title="Select an examination" description="Choose a published examination timetable." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Room</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.rows.map((row) => (
                  <TableRow key={`${row.subjectName}-${row.examDate}`}>
                    <TableCell>{row.examDate ? formatDisplayDate(row.examDate) : "-"}</TableCell>
                    <TableCell className="font-medium">{row.subjectName}</TableCell>
                    <TableCell>
                      {row.examStartTime && row.examEndTime
                        ? `${formatTime12h(row.examStartTime)} – ${formatTime12h(row.examEndTime)}${row.durationLabel ? ` (${row.durationLabel})` : ""}`
                        : "-"}
                    </TableCell>
                    <TableCell>{row.roomName ?? "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}