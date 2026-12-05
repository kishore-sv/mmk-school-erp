import { ApiError } from "../features/platform/errors"
import { FeeCredentialConfigError } from "./fee-credential-config-error"

type PgLikeError = {
  code?: string
  constraint?: string
  detail?: string
  message?: string
  cause?: unknown
}

function unwrapErrorChain(error: unknown): unknown[] {
  const chain: unknown[] = []
  const seen = new Set<unknown>()
  let current: unknown = error
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current)
    chain.push(current)
    current = (current as PgLikeError).cause
  }
  return chain
}

function collectPgContext(error: unknown): { code?: string; constraint?: string; combined: string } {
  const chain = unwrapErrorChain(error)
  let code: string | undefined
  let constraint: string | undefined
  const parts: string[] = []

  for (const item of chain) {
    if (item instanceof Error) {
      parts.push(item.message)
    }
    const record = item as PgLikeError
    if (typeof record.message === "string") {
      parts.push(record.message)
    }
    if (record.code === "23505" || record.code === "23503") {
      code = record.code
    }
    if (record.constraint) {
      constraint = record.constraint
    }
    if (record.detail) {
      parts.push(record.detail)
    }
  }

  return {
    code,
    constraint,
    combined: parts.join(" ").toLowerCase(),
  }
}

function mapUniqueViolation(combined: string, constraint?: string): ApiError {
  const needle = `${combined} ${constraint ?? ""}`.toLowerCase()

  if (
    needle.includes("student_enrollments_roll") ||
    needle.includes("roll_section") ||
    (needle.includes("roll_number") && needle.includes("enrollment"))
  ) {
    return new ApiError(409, "ROLL_TAKEN", "That roll number is already assigned in this section.")
  }
  if (
    needle.includes("student_accounts") ||
    needle.includes("school_username") ||
    needle.includes("login_username")
  ) {
    return new ApiError(
      409,
      "USERNAME_TAKEN",
      "That roll number is already used for another student's portal login.",
    )
  }
  if (needle.includes("roll")) {
    return new ApiError(409, "ROLL_TAKEN", "That roll number is already assigned in this section.")
  }
  if (needle.includes("username") || needle.includes("login")) {
    return new ApiError(
      409,
      "USERNAME_TAKEN",
      "A portal account with this roll number already exists.",
    )
  }
  if (needle.includes("student_number") || needle.includes("studentnumber")) {
    return new ApiError(409, "DUPLICATE", "A student record could not be allocated. Try again.")
  }
  if (needle.includes("staff_number") || needle.includes("employee_id")) {
    return new ApiError(409, "DUPLICATE", "That employee or staff number is already in use.")
  }
  if (needle.includes("parent_number")) {
    return new ApiError(409, "DUPLICATE", "A parent record could not be allocated. Try again.")
  }
  if (needle.includes("school_departments") || needle.includes("department")) {
    return new ApiError(409, "DUPLICATE", "A department with this name or code already exists.")
  }
  if (needle.includes("transport_vehicles_school_registration")) {
    return new ApiError(409, "REGISTRATION_TAKEN", "This registration number is already in use.")
  }
  if (needle.includes("transport_routes_school_code")) {
    return new ApiError(409, "CODE_TAKEN", "This route code is already in use.")
  }
  if (needle.includes("duplicate key") || needle.includes("unique")) {
    return new ApiError(409, "DUPLICATE", "A record with these details already exists.")
  }
  return new ApiError(409, "DUPLICATE", "A record with these details already exists.")
}

/** Map database and ad-hoc errors to stable API responses. */
export function mapKnownRequestError(error: unknown): ApiError | null {
  if (error instanceof FeeCredentialConfigError) {
    return new ApiError(503, error.code, error.message)
  }

  if (!(error instanceof Error)) {
    return null
  }

  if (error.message === "INVALID_DOB") {
    return new ApiError(400, "INVALID_DOB", "Enter a valid date of birth (YYYY-MM-DD).")
  }

  const { code, constraint, combined } = collectPgContext(error)

  const isUnique =
    code === "23505" ||
    combined.includes("duplicate key") ||
    combined.includes("unique constraint") ||
    combined.includes("already exists")

  if (isUnique) {
    return mapUniqueViolation(combined, constraint)
  }

  if (code === "23503" || combined.includes("foreign key")) {
    return new ApiError(400, "VALIDATION_ERROR", "One of the selected values is no longer valid. Refresh and try again.")
  }

  return null
}

export function requestErrorLogMeta(error: unknown): Record<string, string> {
  if (!(error instanceof Error)) {
    return { error: String(error) }
  }
  const { code, constraint, combined } = collectPgContext(error)
  const snippet = combined.slice(0, 280) || error.message || error.name || "unknown"
  return {
    error: snippet,
    ...(code ? { pgCode: code } : {}),
    ...(constraint ? { constraint } : {}),
  }
}