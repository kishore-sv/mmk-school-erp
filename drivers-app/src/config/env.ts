/** Public API base URL (no trailing slash). Set EXPO_PUBLIC_API_BASE_URL in drivers-app/.env */
export function getApiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_BASE_URL?.trim()
  if (fromEnv) {
    return fromEnv.replace(/\/$/, "")
  }
  if (__DEV__) {
    return "http://localhost:4000"
  }
  return "https://api.mmkerp.com"
}

export const DRIVER_MOBILE_CLIENT = "mobile" as const