import type { NormalizedEmailError } from "./types"

type ResendLikeError = {
  name?: string
  message?: string
  statusCode?: number | null
}

export function normalizeResendError(error: ResendLikeError): NormalizedEmailError {
  const statusCode = typeof error.statusCode === "number" ? error.statusCode : undefined
  const message = (error.message ?? "Resend send failed").slice(0, 500)
  if (statusCode === 429 || statusCode === 500 || statusCode === 502 || statusCode === 503) {
    return { code: "PROVIDER_TRANSIENT", message, retryable: true, statusCode }
  }
  if (statusCode === 409) {
    return { code: "IDEMPOTENCY_CONFLICT", message, retryable: false, statusCode }
  }
  if (statusCode === 401 || statusCode === 403) {
    return { code: "PROVIDER_AUTH", message, retryable: false, statusCode }
  }
  if (statusCode === 400 || statusCode === 422) {
    return { code: "PROVIDER_VALIDATION", message, retryable: false, statusCode }
  }
  return { code: "PROVIDER_ERROR", message, retryable: false, statusCode }
}