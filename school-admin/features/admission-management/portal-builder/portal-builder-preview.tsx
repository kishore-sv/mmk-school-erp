"use client"

import { PublicAdmissionsSiteRenderer, type PublicSiteWebsite } from "@/features/admission-management/portal-builder/public-admissions-site-renderer"
import { cn } from "@/lib/utils"
import { formatDisplayDate } from "@/lib/format-display-date"

import { usePortalBuilder } from "./portal-builder-context"

export function PortalBuilderPreview({ className }: { className?: string }) {
  const { state, previewViewport } = usePortalBuilder()
  if (!state) {
    return null
  }
  const website = state.draft.website as PublicSiteWebsite
  const cycle = state.cycles[0] as {
    status?: string
    opensOn?: string | null
    closesOn?: string | null
    eligibleGradeIds?: string[]
    applicationFeeEnabled?: boolean
  } | undefined
  const year = state.academicYears.find((y) => y.status === "active") ?? state.academicYears[0]
  const gradeMap = new Map(state.grades.map((g) => [g.id, g.name]))
  const eligibleIds = cycle?.eligibleGradeIds?.length ? cycle.eligibleGradeIds : state.grades.map((g) => g.id)

  const widthClass =
    previewViewport === "mobile" ? "max-w-sm" : previewViewport === "tablet" ? "max-w-2xl" : "max-w-5xl"

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-muted/30 p-3 w-full h-full", className)}>
      <div className={cn("mx-auto overflow-hidden rounded-lg border bg-background shadow-sm transition-all w-full h-full", widthClass)}>
        {/* <PublicAdmissionsSiteRenderer
          school={{
            name: state.school.name,
            email: (state.draft.settings as { general?: { publicEnquiryEmail?: string } }).general?.publicEnquiryEmail,
            phone: (state.draft.settings as { general?: { contactPhone?: string } }).general?.contactPhone,
            address: (state.draft.settings as { general?: { contactAddress?: string } }).general?.contactAddress,
          }}
          website={website}
          context={{
            admissionsOpen: cycle?.status === "open",
            academicYearName: year?.name ?? null,
            admissionStartDate: cycle?.opensOn ?? year?.admissionStartDate ?? null,
            admissionEndDate: cycle?.closesOn ?? year?.admissionEndDate ?? null,
            eligibleClassNames: eligibleIds.map((id) => gradeMap.get(id) ?? id),
            applicationFeesEnabled: Boolean((cycle as { applicationFeeEnabled?: boolean })?.applicationFeeEnabled),
            formatDate: formatDisplayDate,
          }}
        /> */}
        <iframe src={state?.urls.publicUrl ?? ""} className="min-h-200 w-full" frameBorder="0" />
      </div>
    </div>
  )
}