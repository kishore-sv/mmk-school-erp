"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { schoolApi } from "@/lib/api"
import type { ApplicantApplicationListItem } from "@/lib/admission-types"
import { formatDisplayDate } from "@/lib/format-display-date"

export default function ApplicationsPage() {
  const [items, setItems] = useState<ApplicantApplicationListItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    schoolApi<{ items: ApplicantApplicationListItem[] }>("/admissions/applicant/applications")
      .then((data) => setItems(data.items))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
        <Link className={buttonVariants()} href="/portal/applications/new">
          Start application
        </Link>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All applications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? <p className="text-muted-foreground text-sm">Loading…</p> : null}
          {!loading && items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No applications yet.</p>
          ) : null}
          {items.map((app) => (
            <Link
              key={app.id}
              href={`/portal/applications/${app.id}`}
              className="hover:bg-muted/60 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
            >
              <div>
                <p className="font-medium">{app.studentName}</p>
                <p className="text-muted-foreground text-xs">
                  {app.applicationNumber} · Submitted {formatDisplayDate(app.submittedAt)} · Payment {app.paymentStatus}
                </p>
              </div>
              <StatusBadge value={app.status} />
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}