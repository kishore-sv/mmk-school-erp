export function normalizeRegistrationNumber(input: string): string {
  return input.trim().replace(/\s+/g, " ").toUpperCase()
}

export function normalizeRouteCode(input: string): string {
  return input.trim().toUpperCase()
}

export function suggestRouteCode(routeName: string): string {
  const words = routeName
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) {
    return "ROUTE"
  }
  const acronym = words.map((w) => w[0]).join("").slice(0, 8)
  const suffix = words[words.length - 1]?.replace(/[^A-Z0-9]/g, "").slice(0, 6) ?? ""
  const base = (acronym + (suffix ? `_${suffix}` : "")).replace(/_+/g, "_").slice(0, 24)
  return base || "ROUTE"
}