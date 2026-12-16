"use client"

import { useCallback, useEffect, useState } from "react"
import { IconChevronRight } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Badge } from "@/components/ui/badge"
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
import type { PortalExamReportCard, PortalExamResultsList } from "@/features/exams/exams-types"
import { portalApi } from "@/lib/api"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"
import { cn } from "cn"

function resultStatusClass(status: string) {
  if (status === "pass") {
    return "border-green-500/50 bg-green-500/10 text-green-700 dark:text-green-400"
  }
  if (status === "fail") {
    return "border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-400"
  }
  return ""
}

function formatResultStatus(status: string) {
  return status.replaceAll("_", " ")
}

function formatPublishedAt(iso: string) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function PortalExamsView({
  title,
  description,
  role,
  initialExaminationId,
}: {
  title: string
  description: string
  role: "parent" | "student"
  initialExaminationId?: string | null
}) {
  const { user, ready } = usePortalSession()
  const [list, setList] = useState<PortalExamResultsList | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [reportCard, setReportCard] = useState<PortalExamReportCard | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const loadList = useCallback(async () => {
    setLoading(true)
    try {
      const result = await portalApi<PortalExamResultsList>("/exams/results")
      setList(result)
      const preferred = initialExaminationId?.trim() || null
      setSelectedId((current) => {
        const candidate = preferred || current
        if (candidate && result.items.some((item) => item.examinationId === candidate)) {
          return candidate
        }
        return result.items[0]?.examinationId ?? null
      })
    } catch (caught) {
      notifyApiFailure(caught, "Exam results could not be loaded")
      setList(null)
      setSelectedId(null)
    } finally {
      setLoading(false)
    }
  }, [initialExaminationId])

  const loadDetail = useCallback(async (examinationId: string) => {
    setDetailLoading(true)
    try {
      const result = await portalApi<PortalExamReportCard>(
        `/exams/report-card?examinationId=${encodeURIComponent(examinationId)}`,
      )
      setReportCard(result)
    } catch (caught) {
      notifyApiFailure(caught, "Report card could not be loaded")
      setReportCard(null)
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
      setReportCard(null)
      return
    }
    void loadDetail(selectedId)
  }, [loadDetail, selectedId])

  const subtitle = role === "parent" && list?.contextLabel ? list.contextLabel : description

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{subtitle}</p>
        {list?.academicYearName ? (
          <p className="text-muted-foreground mt-1 text-xs">Academic year {list.academicYearName}</p>
        ) : null}
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : !list || list.items.length === 0 ? (
        <PortalEmptyState
          title="No published results yet"
          description="When the school publishes examination results for the current year, they will appear here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,280px)_1fr]">
          <Card className="h-fit">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Published examinations</CardTitle>
              <CardDescription>
                {list.student.displayName}
                {list.student.rollNumber ? ` · Roll ${list.student.rollNumber}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 p-2 pt-0">
              {list.items.map((item) => (
                <Button
                  key={item.examinationId}
                  type="button"
                  variant={selectedId === item.examinationId ? "secondary" : "ghost"}
                  className="h-auto w-full justify-between px-3 py-2 text-left"
                  onClick={() => setSelectedId(item.examinationId)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.examinationName}</span>
                    <span className="text-muted-foreground block text-xs">
                      {formatDisplayDate(item.publishedAt.slice(0, 10))}
                      {item.grade ? ` · ${item.grade}` : ""} · {item.percentage.toFixed(2)}%
                    </span>
                  </span>
                  <IconChevronRight className="text-muted-foreground size-4 shrink-0" />
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {reportCard?.examinationName ?? list.items.find((i) => i.examinationId === selectedId)?.examinationName ?? "Report card"}
              </CardTitle>
              {reportCard ? (
                <CardDescription>
                  {reportCard.gradeName} {reportCard.sectionName} · Published {formatPublishedAt(reportCard.publishedAt)}
                </CardDescription>
              ) : null}
            </CardHeader>
            <CardContent>
              {detailLoading ? (
                <Skeleton className="h-48 w-full" />
              ) : !reportCard ? (
                <PortalEmptyState title="Select an examination" description="Choose a published examination to view the full report card." />
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={cn("capitalize", resultStatusClass(reportCard.student.resultStatus))}>
                      {formatResultStatus(reportCard.student.resultStatus)}
                    </Badge>
                    {reportCard.student.grade ? (
                      <Badge variant="secondary">Grade {reportCard.student.grade}</Badge>
                    ) : null}
                    <span className="text-sm tabular-nums">
                      Overall {reportCard.student.percentage.toFixed(2)}% (
                      {reportCard.student.totalObtained}/{reportCard.student.totalMax})
                    </span>
                  </div>

                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Subject</TableHead>
                        <TableHead className="text-right">Marks</TableHead>
                        <TableHead className="text-right hidden sm:table-cell">%</TableHead>
                        <TableHead className="text-right">Grade</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportCard.student.subjects.map((subject) => (
                        <TableRow key={subject.subjectName}>
                          <TableCell className="font-medium">{subject.subjectName}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {subject.obtained}/{subject.maxMarks}
                          </TableCell>
                          <TableCell className="text-right tabular-nums hidden sm:table-cell">
                            {subject.percentage.toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-right">{subject.grade ?? "-"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}