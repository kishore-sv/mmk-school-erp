/** Normalize Indian mobile numbers to a consistent login username (E.164 when possible). */
export function normalizeParentLoginPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (digits.length === 10) {
    return `+91${digits}`
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`
  }
  if (raw.trim().startsWith("+") && digits.length >= 10) {
    return `+${digits}`
  }
  return digits.length >= 10 ? digits : raw.trim()
}