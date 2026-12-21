export type ImportIssueLike = { field?: string; message: string; severity: "error" | "warning" }

/** Optional http(s) photo link for bulk import rows. */
export function parseOptionalImportPhotoUrl(raw: string, issues: ImportIssueLike[]): string | undefined {
  const value = raw.trim()
  if (!value) {
    return undefined
  }
  try {
    const url = new URL(value)
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      issues.push({ field: "photo_url", message: "Photo URL must use http:// or https://.", severity: "error" })
      return undefined
    }
    return url.href
  } catch {
    issues.push({ field: "photo_url", message: "Enter a valid photo URL.", severity: "error" })
    return undefined
  }
}