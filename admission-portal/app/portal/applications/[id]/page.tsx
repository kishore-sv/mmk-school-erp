"use client"

import { useParams } from "next/navigation"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { schoolApi } from "@/lib/api"
import { readApplicantToken } from "@/lib/applicant-session"
import { formatDisplayDate } from "@/lib/format-display-date"

type ApplicationDetail = {
  id: string
  applicationNumber: string
  status: string
  studentName: string
  editable: boolean
  paymentStatus: string
  applicationFeeAmountPaise?: number | null
  timeline?: Array<{ id: string; summary: string; createdAt: string }>
  activeCorrection?: { instructions: string; deadline?: string | null; fieldKeys: string[]; documentKeys: string[] } | null
}

export default function ApplicationDetailPage() {
  const params = useParams<{ id: string }>()
  const [detail, setDetail] = useState<ApplicationDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    schoolApi<ApplicationDetail>(`/admissions/applicant/applications/${params.id}`)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setLoading(false))
  }, [params.id])

  async function downloadPdf() {
    const token = readApplicantToken()
    const response = await fetch(`/api/v1/school/admissions/applicant/applications/${params.id}/pdf`, {
      headers: token ? { "x-admission-applicant-token": token } : {},
    })
    if (!response.ok) {
      toast.error("Could not download PDF.")
      return
    }
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `${detail?.applicationNumber ?? "application"}.pdf`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  async function submitApplication() {
    try {
      await schoolApi(`/admissions/applicant/applications/${params.id}/submit`, { method: "POST" })
      toast.success("Application submitted.")
      const refreshed = await schoolApi<ApplicationDetail>(`/admissions/applicant/applications/${params.id}`)
      setDetail(refreshed)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Submission failed.")
    }
  }

  if (loading) {
    return <p className="text-muted-foreground text-sm">Loading application…</p>
  }
  if (!detail) {
    return <p className="text-muted-foreground text-sm">Application not found.</p>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{detail.studentName}</h1>
          <p className="text-muted-foreground text-sm">{detail.applicationNumber}</p>
        </div>
        <StatusBadge value={detail.status} />
      </div>
      {detail.activeCorrection ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Corrections required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{detail.activeCorrection.instructions}</p>
            <p className="text-muted-foreground">
              Deadline: {formatDisplayDate(detail.activeCorrection.deadline ?? null)}
            </p>
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {detail.status === "draft" ? (
            <Button type="button" onClick={submitApplication}>
              Submit application
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={downloadPdf}>
            Download PDF
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Timeline</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(detail.timeline ?? []).map((event) => (
            <div key={event.id} className="border-l-2 pl-3">
              <p className="text-sm">{event.summary}</p>
              <p className="text-muted-foreground text-xs">{formatDisplayDate(event.createdAt)}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}