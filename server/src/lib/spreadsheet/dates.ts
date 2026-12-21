/** Parse DD/MM/YYYY or YYYY-MM-DD to ISO date string. */
export function parseImportDate(value: string): { iso: string } | { error: string } {
  const trimmed = value.trim()
  if (!trimmed) {
    return { error: "Date is required." }
  }
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (isoMatch) {
    const [, y, m, d] = isoMatch
    if (!isValidDate(Number(y), Number(m), Number(d))) {
      return { error: "Invalid date." }
    }
    return { iso: trimmed }
  }
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed)
  if (dmy) {
    const [, d, m, y] = dmy
    const day = Number(d)
    const month = Number(m)
    const year = Number(y)
    if (!isValidDate(year, month, day)) {
      return { error: "Invalid date. Use DD/MM/YYYY." }
    }
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    return { iso }
  }
  return { error: "Invalid date. Use DD/MM/YYYY." }
}

function isValidDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) {
    return false
  }
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function formatExportDate(iso: string | null | undefined): string {
  if (!iso) {
    return ""
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) {
    return iso
  }
  const [, y, m, d] = match
  return `${d}/${m}/${y}`
}