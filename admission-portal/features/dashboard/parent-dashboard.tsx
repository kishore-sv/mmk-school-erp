"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { schoolApi } from "@/lib/api"
import type { ApplicantApplicationListItem, PortalContextResponse } from "@/lib/admission-types"
import { formatDisplayDate } from "@/lib/format-display-date"

export function ParentDashboard({ context }: { context: PortalContextResponse }) {
  const [applications, setApplications] = useState<ApplicantApplicationListItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    schoolApi<{ items: ApplicantApplicationListItem[] }>("/admissions/applicant/applications")
      .then((data) => setApplications(data.items))
      .catch(() => setApplications([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <DashboardOverview context={context} />
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">Your applications</CardTitle>
          {context.admissionsOpen ? (
            <Link className={buttonVariants()} href="/portal/applications/new">
              Start application
            </Link>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? <p className="text-muted-foreground text-sm">Loading applications…</p> : null}
          {!loading && applications.length === 0 ? (
            <p className="text-muted-foreground text-sm">You have not started an application yet.</p>
          ) : null}
          {applications.slice(0, 5).map((app) => (
            <Link
              key={app.id}
              href={`/portal/applications/${app.id}`}
              className="hover:bg-muted/60 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 transition-colors"
            >
              <div>
                <p className="font-medium">{app.studentName}</p>
                <p className="text-muted-foreground text-xs">
                  {app.applicationNumber} · {app.gradeName ?? "Class"} · Updated {formatDisplayDate(app.updatedAt)}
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

function DashboardOverview({ context }: { context: PortalContextResponse }) {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="text-muted-foreground text-sm">
        Admission year {context.academicYear?.name ?? "—"} ·{" "}
        {formatDisplayDate(context.academicYear?.admissionStartDate)} to{" "}
        {formatDisplayDate(context.academicYear?.admissionEndDate)}
      </p>
      <StatusBadge value={context.admissionsOpen ? "active" : "applications closed"} />
    </div>
  )
}