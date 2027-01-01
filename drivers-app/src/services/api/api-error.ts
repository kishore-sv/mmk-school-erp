export type ApiFailure = Error & {
  status: number
  code?: string
}

export function isAuthError(error: ApiFailure): boolean {
  return error.status === 401 || error.code === "INVALID_SESSION" || error.code === "UNAUTHENTICATED"
}

export function isPasswordChangeRequired(error: ApiFailure): boolean {
  return error.code === "PASSWORD_CHANGE_REQUIRED"
}

export function toApiFailure(error: unknown, fallback = "The request could not be completed."): ApiFailure {
  if (error && typeof error === "object" && "message" in error) {
    return error as ApiFailure
  }
  const wrapped = new Error(fallback) as ApiFailure
  wrapped.status = 0
  return wrapped
}