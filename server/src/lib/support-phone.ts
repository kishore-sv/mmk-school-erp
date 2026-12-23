import { normalizeParentLoginPhone } from "./phone-normalize"

/** Normalize and validate support phone numbers (Indian + international). */
export function normalizeSupportPhone(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) {
    throw new Error("Phone number is required.")
  }
  const digits = trimmed.replace(/\D/g, "")
  if (digits.length < 7 || digits.length > 15) {
    throw new Error("Phone number must be between 7 and 15 digits.")
  }
  if (trimmed.startsWith("+")) {
    return `+${digits}`
  }
  if (digits.length === 10) {
    return `+91${digits}`
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`
  }
  return normalizeParentLoginPhone(trimmed).startsWith("+")
    ? normalizeParentLoginPhone(trimmed)
    : `+${digits}`
}

export function isValidSupportPhone(raw: string): boolean {
  try {
    normalizeSupportPhone(raw)
    return true
  } catch {
    return false
  }
}