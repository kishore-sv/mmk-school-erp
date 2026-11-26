import { ApiError } from "../features/platform/errors"

type PgLikeError = Error & { code?: string; constraint?: string; detail?: string }

function pgMessage(error: PgLikeError): string {
  return [error.message, error.detail, error.constraint].filter(Boolean).join(" ").toLowerCase()
}

/** Map database and ad-hoc errors to stable API responses. */
export function mapKnownRequestError(error: unknown): ApiError | null {
  if (!(error instanceof Error)) {
    return null
  }

  if (error.message === "INVALID_DOB") {
    return new ApiError(400, "INVALID_DOB", "Enter a valid date of birth (YYYY-MM-DD).")
  }

  const pg = error as PgLikeError
  const combined = pgMessage(pg)
  const isUnique =
    pg.code === "23505" ||
    combined.includes("unique") ||
    combined.includes("duplicate") ||
    combined.includes("already exists")

  if (isUnique) {
    if (combined.includes("roll")) {
      return new ApiError(409, "ROLL_TAKEN", "That roll number is already assigned in this section.")
    }
    if (combined.includes("username") || combined.includes("login")) {
      return new ApiError(409, "USERNAME_TAKEN", "A portal account with this roll number already exists.")
    }
    if (combined.includes("student_number") || combined.includes("studentnumber")) {
      return new ApiError(409, "DUPLICATE", "A student record could not be allocated. Try again.")
    }
    return new ApiError(409, "DUPLICATE", "A record with these details already exists.")
  }

  if (pg.code === "23503" || combined.includes("foreign key")) {
    return new ApiError(400, "VALIDATION_ERROR", "One of the selected values is no longer valid. Refresh and try again.")
  }

  return null
}

export function requestErrorLogMeta(error: unknown): Record<string, string> {
  if (!(error instanceof Error)) {
    return { error: String(error) }
  }
  const pg = error as PgLikeError
  return {
    error: error.message || error.name || "unknown",
    ...(pg.code ? { pgCode: pg.code } : {}),
    ...(pg.constraint ? { constraint: pg.constraint } : {}),
  }
}