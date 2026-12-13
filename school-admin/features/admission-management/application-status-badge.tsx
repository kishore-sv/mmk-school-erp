import { Badge } from "@/components/ui/badge"
import { cn } from "cn"

import type { ApplicationStatus } from "@/lib/admissions/types"

const STATUS_CLASS: Record<ApplicationStatus, string> = {
  draft: "border-muted-foreground/30 bg-muted text-muted-foreground",
  submitted: "border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-300",
  under_review: "border-violet-500/40 bg-violet-500/10 text-violet-800 dark:text-violet-300",
  correction_required: "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200",
  accepted: "border-green-500/40 bg-green-500/10 text-green-800 dark:text-green-300",
  rejected: "border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300",
  withdrawn: "border-muted-foreground/30 bg-muted text-muted-foreground",
  enrolled: "border-green-600/40 bg-green-600/10 text-green-900 dark:text-green-200",
}

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  correction_required: "Correction required",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  enrolled: "Enrolled",
}

export function ApplicationStatusBadge({
  status,
  className,
}: {
  status: ApplicationStatus | string
  className?: string
}) {
  const key = status as ApplicationStatus
  const label = STATUS_LABEL[key] ?? String(status).replaceAll("_", " ")
  const tone = STATUS_CLASS[key] ?? "border-border bg-muted"
  return (
    <Badge variant="outline" className={cn(tone, className)}>
      {label}
    </Badge>
  )
}