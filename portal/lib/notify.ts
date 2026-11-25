import { toast } from "sonner"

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
  const detail = failure.details?.[0]
  const description = detail ? `${detail.path}: ${detail.message}` : failure.message
  toast.error(title, description ? { description } : undefined)
}