import { env } from "../../../config"

function admissionPortalRevalidateUrl(schoolCode: string): string | undefined {
  if (env.ADMISSION_PORTAL_REVALIDATE_URL?.trim()) {
    return env.ADMISSION_PORTAL_REVALIDATE_URL.trim()
  }
  if (env.NODE_ENV !== "production") {
    return `http://127.0.0.1:${env.SCHOOL_ADMISSIONS_LOCAL_PORT}/api/revalidate`
  }
  const code = schoolCode.toLowerCase().trim()
  const base = env.SCHOOL_ADMISSIONS_PRODUCTION_BASE_DOMAIN.trim()
  if (!code || !base) {
    return undefined
  }
  return `https://${code}.${base}/api/revalidate`
}

/** @returns true when the admissions app acknowledged cache invalidation */
export async function invalidateAdmissionPortalSiteCache(schoolCode: string, publicationVersion: number) {
  const baseUrl = admissionPortalRevalidateUrl(schoolCode)
  const secret = env.ADMISSION_PORTAL_REVALIDATE_SECRET?.trim()
  if (!baseUrl || !secret) {
    if (env.NODE_ENV === "production") {
      console.warn(
        `Admission portal revalidate skipped (missing ADMISSION_PORTAL_REVALIDATE_SECRET or URL) for ${schoolCode.toLowerCase()}`,
      )
    }
    return false
  }
  try {
    const response = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ schoolCode: schoolCode.toLowerCase(), publicationVersion }),
    })
    if (!response.ok) {
      console.warn(
        `Admission portal cache revalidate failed (${response.status}) for school ${schoolCode.toLowerCase()}`,
      )
      return false
    }
    return true
  } catch (error) {
    console.warn(
      `Admission portal cache revalidate request failed for school ${schoolCode.toLowerCase()}:`,
      error,
    )
    return false
  }
}