"use client"

import { useParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { isApplicationCheckoutReady } from "@/features/payments/checkout-types"
import { launchApplicationFeeCheckout } from "@/features/payments/online-checkout"
import { initiateApplicationFeePayment } from "@/features/payments/payment-api"
import { schoolApi } from "@/lib/api"
import { readApplicantToken } from "@/lib/applicant-session"
import { formatDisplayDate } from "@/lib/format-display-date"
import { formatInr } from "@/lib/format-inr"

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

function feeRequired(detail: ApplicationDetail) {
  const amount = detail.applicationFeeAmountPaise ?? 0
  return detail.status === "draft" && amount > 0 && detail.paymentStatus !== "not_required"
}

function canSubmit(detail: ApplicationDetail) {
  if (detail.status !== "draft") {
    return false
  }
  if (!feeRequired(detail)) {
    return true
  }
  return detail.paymentStatus === "paid"
}

export default function ApplicationDetailPage() {
  const params = useParams<{ id: string }>()
  const [detail, setDetail] = useState<ApplicationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)

  const refresh = useCallback(async () => {
    const data = await schoolApi<ApplicationDetail>(`/admissions/applicant/applications/${params.id}`)
    setDetail(data)
    return data
  }, [params.id])

  useEffect(() => {
    refresh()
      .catch(() => setDetail(null))
      .finally(() => setLoading(false))
  }, [refresh])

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

  async function payApplicationFee() {
    if (!detail) {
      return
    }
    setPaying(true)
    try {
      const idempotencyKey = `adm-${detail.id}-${Date.now()}`
      const order = await initiateApplicationFeePayment(detail.id, idempotencyKey)
      if (order.reused || !isApplicationCheckoutReady(order.checkout)) {
        await refresh()
        toast.success("Application fee is already paid.")
        return
      }
      await launchApplicationFeeCheckout(order.checkout, {
        onComplete: async () => {
          toast.success("Payment submitted.", {
            description: "Your application will update when the gateway confirms payment.",
          })
          await refresh()
        },
        onClose: () => {
          void refresh()
        },
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start payment.")
    } finally {
      setPaying(false)
    }
  }

  async function submitApplication() {
    try {
      await schoolApi(`/admissions/applicant/applications/${params.id}/submit`, { method: "POST" })
      toast.success("Application submitted.")
      await refresh()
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

  const showFeeCard = feeRequired(detail)
  const feePaid = detail.paymentStatus === "paid"
  const submitBlocked = showFeeCard && !feePaid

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
      {showFeeCard ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Application fee</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              Amount due:{" "}
              <span className="font-semibold">{formatInr(detail.applicationFeeAmountPaise ?? 0)}</span>
            </p>
            <p className="text-muted-foreground">
              Payment status: <StatusBadge value={detail.paymentStatus} />
            </p>
            <p className="text-muted-foreground text-xs">
              Pay online with UPI, card, or net banking through the school&apos;s active payment gateway (same as parent
              fee payments).
            </p>
            {!feePaid ? (
              <Button type="button" disabled={paying} onClick={() => void payApplicationFee()}>
                {paying ? "Opening payment…" : "Pay application fee"}
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {canSubmit(detail) ? (
              <Button type="button" onClick={submitApplication}>
                Submit application
              </Button>
            ) : detail.status === "draft" && submitBlocked ? (
              <Button type="button" disabled>
                Submit application
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={downloadPdf}>
              Download PDF
            </Button>
          </div>
          {submitBlocked ? (
            <p className="text-muted-foreground text-xs">Complete the application fee payment before submitting.</p>
          ) : null}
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