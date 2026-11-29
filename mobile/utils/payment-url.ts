import { getApiBaseUrl } from "../config/env"

const ALLOWED_HOST_SUFFIXES = [".mmkerp.com", ".localhost", ".ngrok-free.dev", ".ngrok.io"]

export function isAllowedPaymentUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false
    }
    if (parsed.protocol === "http:" && !parsed.hostname.endsWith(".localhost")) {
      return false
    }
    return ALLOWED_HOST_SUFFIXES.some(
      (suffix) => parsed.hostname === suffix.slice(1) || parsed.hostname.endsWith(suffix),
    )
  } catch {
    return false
  }
}

/** Portal web origin for fee WebView; derived from API host when possible. */
export function portalWebBaseUrl(schoolCode: string): string {
  const code = schoolCode.toLowerCase()
  const api = getApiBaseUrl()
  try {
    const host = new URL(api).hostname
    if (host.includes("localhost") || host.includes("127.0.0.1")) {
      return `http://${code}.localhost:3002`
    }
  } catch {
    /* fall through */
  }
  if (__DEV__) {
    return `http://${code}.localhost:3002`
  }
  return `https://${code}.mmkerp.com`
}