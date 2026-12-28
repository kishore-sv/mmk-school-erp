const NETWORK_ERROR_PATTERNS = [
  /network request failed/i,
  /java\.(net|io)\./i,
  /unable to resolve host/i,
  /failed to connect/i,
  /failed to fetch/i,
  /timeout/i,
  /TimeoutError/i,
  /ERR_NETWORK/i,
  /ENOTFOUND/i,
  /ECONNREFUSED/i,
] as const

export function isNetworkErrorMessage(message: string): boolean {
  const text = message.trim()
  if (!text) {
    return false
  }
  return NETWORK_ERROR_PATTERNS.some((pattern) => pattern.test(text))
}

export const OFFLINE_USER_MESSAGE = "No internet connection. Check your network and try again."

export function formatNetworkErrorMessage(message: string): string {
  if (isNetworkErrorMessage(message)) {
    return OFFLINE_USER_MESSAGE
  }
  return message
}