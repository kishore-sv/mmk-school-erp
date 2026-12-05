const ALLOWED_HOST_SUFFIXES = [".mmkerp.com", ".localhost", ".ngrok-free.dev", ".ngrok.io", ".ngrok.app"]

function isPrivateIpv4(host: string): boolean {
  const match = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host)
  if (!match) return false
  const a = Number(match[1])
  const b = Number(match[2])
  if (a === 10) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  return false
}

function hostnameAllowed(hostname: string): boolean {
  if (__DEV__ && isPrivateIpv4(hostname)) {
    return true
  }
  return ALLOWED_HOST_SUFFIXES.some(
    (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
  )
}

/** Allow payment handoff entry (API) and redirects to school portal hosts. */
export function isAllowedPaymentUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false
    }
    if (!hostnameAllowed(parsed.hostname)) {
      return false
    }
    if (
      parsed.protocol === "http:" &&
      !parsed.hostname.endsWith(".localhost") &&
      !isPrivateIpv4(parsed.hostname)
    ) {
      return false
    }
    return true
  } catch {
    return false
  }
}

/** Handoff must target this user’s school portal host (server builds the URL from login school code). */
export function assertHandoffUrlMatchesSchool(handoffUrl: string, schoolCode: string): void {
  const target = new URL(handoffUrl)
  const code = schoolCode.trim().toLowerCase()
  const hostname = target.hostname.toLowerCase()
  const onSchoolPortal =
    hostname === `${code}.mmkerp.com` ||
    hostname === `${code}.localhost` ||
    (hostname.startsWith(`${code}.`) && hostnameAllowed(hostname))
  if (!onSchoolPortal) {
    throw new Error("The payment link does not match your school.")
  }
  if (!target.pathname.includes("/portal/auth/mobile-handoff/")) {
    throw new Error("The payment link is not valid.")
  }
}