const NETWORK_ERROR_PATTERNS = [
  /network request failed/i,
  /failed to fetch/i,
  /load failed/i,
  /fetch failed/i,
  /timeout/i,
  /TimeoutError/i,
  /ERR_NETWORK/i,
  /ENOTFOUND/i,
  /ECONNREFUSED/i,
  /ECONNRESET/i,
  /socket hang up/i,
] as const

export function isNetworkErrorMessage(message: string): boolean {
  const text = message.trim()
  if (!text) {
    return false
  }
  return NETWORK_ERROR_PATTERNS.some((pattern) => pattern.test(text))
}