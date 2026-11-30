import { expect, test } from "bun:test"

function decodeBase64Url(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/")
  const padLen = (4 - (padded.length % 4)) % 4
  return atob(padded + "=".repeat(padLen))
}

function readAccessTokenExpiryUnix(accessToken: string): number | null {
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

function accessTokenNeedsRefresh(accessToken: string, skewSeconds = 60): boolean {
  const exp = readAccessTokenExpiryUnix(accessToken)
  if (!exp) {
    return true
  }
  return exp * 1000 <= Date.now() + skewSeconds * 1000
}

function makeToken(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "")
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "")
  return `${header}.${body}.signature`
}

test("mobile access token refresh hint", () => {
  const future = Math.floor(Date.now() / 1000) + 120
  const soon = Math.floor(Date.now() / 1000) + 10
  expect(accessTokenNeedsRefresh(makeToken({ exp: future }), 60)).toBe(false)
  expect(accessTokenNeedsRefresh(makeToken({ exp: soon }), 60)).toBe(true)
})