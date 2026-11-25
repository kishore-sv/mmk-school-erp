import { toast } from "sonner"

import { formatApiFailureDescription } from "@/lib/format-api-error"

/** Align with `@/lib/api` once portal HTTP client is shared; used by {@link notifyApiFailure}. */
type ApiFailure = Error & {
  details?: Array<{ path: string; message: string }>
}

/** Short confirmation after a save, status change, or upload. */
export function notifySuccess(title: string, description?: string) {
  toast.success(title, description ? { description } : undefined)
}

/** Failure for an action (use {@link notifyApiFailure} when the error came from `api()`). */
export function notifyError(title: string, description?: string) {
  toast.error(title, description ? { description } : undefined)
}

/** Map an `ApiFailure` (or unknown catch) to a consistent error toast. */
export function notifyApiFailure(caught: unknown, title: string) {
  const failure = caught as ApiFailure
  const description = formatApiFailureDescription(failure)
  toast.error(title, description ? { description } : undefined)
}