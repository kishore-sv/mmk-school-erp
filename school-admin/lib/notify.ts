import { toast } from "sonner"

import type { ApiFailure } from "@/lib/api"
import { formatApiFailureDescription } from "@/lib/format-api-error"

/** Short confirmation after a save, status change, or upload. */
export function notifySuccess(title: string, description?: string) {
  toast.success(title, description ? { description } : undefined)
}

/** Failure for an admin action (use {@link notifyApiFailure} when the error came from `api()`). */
export function notifyError(title: string, description?: string) {
  toast.error(title, description ? { description } : undefined)
}

/** Map an `ApiFailure` (or unknown catch) to a consistent error toast. */
export function notifyApiFailure(caught: unknown, title: string) {
  const failure = caught as ApiFailure
  const description = formatApiFailureDescription(failure)
  toast.error(title, description ? { description } : undefined)
}