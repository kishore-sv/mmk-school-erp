/** Display date as DD/MM/YYYY for notification copy (date-only, Asia/Kolkata calendar). */

export function formatSchoolDateDisplay(isoDate: string): string {
  const [year, month, day] = isoDate.split("-")
  if (!year || !month || !day) {
    return isoDate
  }
  return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`
}