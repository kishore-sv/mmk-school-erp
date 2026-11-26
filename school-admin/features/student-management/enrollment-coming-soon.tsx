"use client"

import { IconInfoCircle } from "@tabler/icons-react"

export function EnrollmentComingSoon() {
  return (
    <div className="flex max-w-xl flex-col gap-3 rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
      <div className="flex items-center gap-2 font-medium text-foreground">
        <IconInfoCircle className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <span>Enrollment and admissions</span>
      </div>
      <p>
        Class placement changes, promotion history, and admission-to-enrollment workflows will be added in a later
        milestone. For now, register new students from the student directory and manage their active enrollment on each
        profile.
      </p>
    </div>
  )
}