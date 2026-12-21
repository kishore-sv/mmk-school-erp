import { ApiError } from "../../features/platform/errors"

type NamedEntity = { id: string; name: string; code: string }

/** Match by code (case-insensitive) or unique name (case-insensitive). */
export function resolveByCodeOrName<T extends NamedEntity>(
  items: T[],
  raw: string,
  label: string,
): { id: string } | { error: string } {
  const value = raw.trim()
  if (!value) {
    return { error: `${label} is required.` }
  }
  const byCode = items.filter((i) => i.code.toLowerCase() === value.toLowerCase())
  if (byCode.length === 1) {
    return { id: byCode[0]!.id }
  }
  if (byCode.length > 1) {
    return { error: `Multiple ${label} records match that code.` }
  }
  const byName = items.filter((i) => i.name.toLowerCase() === value.toLowerCase())
  if (byName.length === 1) {
    return { id: byName[0]!.id }
  }
  if (byName.length > 1) {
    return { error: `Multiple ${label} records match that name. Use the code instead.` }
  }
  return { error: `${label} not found.` }
}

export function parseBooleanCell(value: string, defaultValue?: boolean): boolean | undefined {
  const v = value.trim().toLowerCase()
  if (!v) {
    return defaultValue
  }
  if (["yes", "true", "1", "y"].includes(v)) {
    return true
  }
  if (["no", "false", "0", "n"].includes(v)) {
    return false
  }
  return defaultValue
}

export function requireEnum<T extends string>(value: string, allowed: readonly T[], label: string): T | { error: string } {
  const v = value.trim().toLowerCase()
  if (!v) {
    return { error: `${label} is required.` }
  }
  const match = allowed.find((a) => a.toLowerCase() === v || a.replace(/_/g, " ") === v.replace(/_/g, " "))
  if (!match) {
    return { error: `Invalid ${label}. Allowed: ${allowed.join(", ")}.` }
  }
  return match
}

export function assertUniqueHeaders(headers: string[], expected: readonly string[]) {
  const headerSet = new Set(headers.map((h) => h.trim().toLowerCase()))
  const missing = expected.filter((h) => !headerSet.has(h.toLowerCase()))
  if (missing.length > 0) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      `The file is missing required columns: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? "…" : ""}. Download the sample template.`,
    )
  }
}