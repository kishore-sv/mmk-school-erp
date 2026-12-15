/** Compact class group avatar text, e.g. `5-a`, `4-b`. */
export function formatClassGroupAvatarLabel(
  gradeName: string | null | undefined,
  sectionName: string | null | undefined,
): string {
  const gradeDigits = (gradeName ?? "").replace(/\D/g, "")
  const gradePart = gradeDigits || (gradeName ?? "").trim().split(/\s+/).pop()?.toLowerCase() || "?"
  let sectionPart = (sectionName ?? "").trim()
  sectionPart = sectionPart.replace(/^section\s+/i, "").trim()
  sectionPart = sectionPart.toLowerCase() || "?"
  if (!gradeName?.trim() && !sectionName?.trim()) {
    return "?"
  }
  return `${gradePart}-${sectionPart}`
}