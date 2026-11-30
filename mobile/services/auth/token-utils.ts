function decodeBase64Url(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/")
  const padLen = (4 - (padded.length % 4)) % 4
  const normalized = padded + "=".repeat(padLen)
  return atob(normalized)
}

export function readAccessTokenExpiryUnix(accessToken: string): number | null {
  const parts = accessToken.split(".")
  if (parts.length !== 3) {
    return null
  }
  try {
    const payload = JSON.parse(decodeBase64Url(parts[1]!)) as { exp?: number }
    return typeof payload.exp === "number" ? payload.exp : null
  } catch {
    return null
  }
}

export function accessTokenNeedsRefresh(accessToken: string, skewSeconds = 60): boolean {
  const exp = readAccessTokenExpiryUnix(accessToken)
  if (!exp) {
    return true
  }
  return exp * 1000 <= Date.now() + skewSeconds * 1000
}