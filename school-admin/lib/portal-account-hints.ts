/** Example initial password from an ISO date (YYYY-MM-DD) as DDMMYYYY — not the actual secret. */
export function dobPasswordExample(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
  if (!match) {
    return null
  }
  const [, year, month, day] = match
  return `${day}${month}${year}`
}

export function schoolPortalUsernameExample(schoolCode: string | null | undefined) {
  const code = schoolCode?.trim()
  if (!code) {
    return "SCHOOL-######"
  }
  return `${code}-######`
}