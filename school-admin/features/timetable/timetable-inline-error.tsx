import { IconAlertCircle } from "@tabler/icons-react"

import { formatApiFailureDescription } from "@/lib/format-api-error"

export function formatTimetableApiError(caught: unknown): string {
  return formatApiFailureDescription(caught)
}

export function TimetableInlineError({
  message,
  title,
}: {
  message: string | null | undefined
  title?: string
}) {
  if (!message?.trim()) {
    return null
  }
  return (
    <div
      role="alert"
      className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
    >
      <IconAlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title ? <p className="font-medium">{title}</p> : null}
        <p className={title ? "mt-0.5 text-destructive/95" : undefined}>{message}</p>
      </div>
    </div>
  )
}