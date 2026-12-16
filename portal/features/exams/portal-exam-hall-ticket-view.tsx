"use client"

import { useCallback, useEffect, useState } from "react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalExamHallTicketList } from "@/features/exams/exams-types"
import { portalApi } from "@/lib/api"
import { downloadPortalPdf, hallTicketFilename, openPortalPdfInNewTab } from "@/lib/download-portal-pdf"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

export function PortalExamHallTicketView({
  role,
  initialExaminationId,
}: {
  role: "student" | "parent"
  initialExaminationId?: string | null
}) {
  const { user, ready } = usePortalSession()
  const [list, setList] = useState<PortalExamHallTicketList | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [pdfPending, setPdfPending] = useState(false)

  const pdfPath = selectedId
    ? `/api/v1/school/portal/exams/hall-ticket/pdf?examinationId=${encodeURIComponent(selectedId)}`
    : null

  const loadList = useCallback(async () => {
    setLoading(true)
    try {
      const result = await portalApi<PortalExamHallTicketList>("/exams/hall-tickets")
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
      notifyApiFailure(error, "Hall tickets could not be loaded")
      setList(null)
    } finally {
      setLoading(false)
    }
  }, [initialExaminationId])

  useEffect(() => {
    if (!ready || !user) {
      return
    }
    void loadList()
  }, [loadList, ready, user, user?.selectedStudent?.studentId])

  if (!ready || loading) {
    return <Skeleton className="h-48 w-full" />
  }

  if (!list || list.items.length === 0) {
    return (
      <PortalEmptyState
        title="No hall ticket available"
        description="When the school publishes your hall ticket, you can download it here."
      />
    )
  }

  const selected = list.items.find((item) => item.examinationId === selectedId)

  async function runPdfAction(action: "view" | "download") {
    if (!pdfPath || !selected) {
      return
    }
    setPdfPending(true)
    try {
      const filename = hallTicketFilename(selected.examinationName)
      if (action === "view") {
        await openPortalPdfInNewTab(pdfPath)
      } else {
        await downloadPortalPdf(pdfPath, filename)
      }
    } catch (error) {
      notifyApiFailure(error, "Hall ticket could not be opened")
    } finally {
      setPdfPending(false)
    }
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
        <CardHeader>
          <CardTitle className="text-base">{selected?.examinationName ?? "Hall ticket"}</CardTitle>
          {selected ? (
            <CardDescription>Published {formatDisplayDate(selected.publishedAt.slice(0, 10))}</CardDescription>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-muted-foreground text-sm">
            Download your official hall ticket PDF.
          </p>
          {selectedId ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" disabled={pdfPending} onClick={() => void runPdfAction("view")}>
                View PDF
              </Button>
              <Button type="button" disabled={pdfPending} onClick={() => void runPdfAction("download")}>
                Download PDF
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}