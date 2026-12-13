const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/

export function parseAdmissionHost(rawHost: string): boolean {
  const trimmed = rawHost.trim().toLowerCase()
  const colon = trimmed.lastIndexOf(":")
  const hasPort = colon > -1 && /^\d+$/.test(trimmed.slice(colon + 1))
  const hostname = (hasPort ? trimmed.slice(0, colon) : trimmed).replace(/\.+$/g, "")
  const port = hasPort ? trimmed.slice(colon + 1) : ""
  const localBase = process.env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN ?? "localhost"
  const admissionsProd = process.env.SCHOOL_ADMISSIONS_PRODUCTION_BASE_DOMAIN ?? "admissions.mmkerp.com"
  const localPort = process.env.SCHOOL_ADMISSIONS_LOCAL_PORT ?? "3003"
  if (!hostname || hostname === "localhost" || hostname === localBase || hostname === admissionsProd) {
    return false
  }
  let label = ""
  if (hostname.endsWith(`.${admissionsProd}`)) {
    label = hostname.slice(0, -(admissionsProd.length + 1))
  } else if (hostname.endsWith(`.${localBase}`)) {
    if (port && port !== localPort) {
      return false
    }
    label = hostname.slice(0, -(localBase.length + 1))
  } else if (!hostname.includes(".")) {
    return false
  } else {
    return true
  }
  return Boolean(label) && !label.includes(".") && LABEL.test(label)
}