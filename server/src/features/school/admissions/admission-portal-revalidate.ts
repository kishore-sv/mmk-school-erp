import { env } from "../../../config"

function defaultAdmissionPortalRevalidateUrl(): string | undefined {
  if (env.ADMISSION_PORTAL_REVALIDATE_URL?.trim()) {
    return env.ADMISSION_PORTAL_REVALIDATE_URL.trim()
  }
  if (env.NODE_ENV !== "production") {
    return `http://127.0.0.1:${env.SCHOOL_ADMISSIONS_LOCAL_PORT}/api/revalidate`
  }
  return undefined
}

export async function invalidateAdmissionPortalSiteCache(schoolCode: string, publicationVersion: number) {
  const baseUrl = defaultAdmissionPortalRevalidateUrl()
  const secret = env.ADMISSION_PORTAL_REVALIDATE_SECRET?.trim()
  if (!baseUrl || !secret) {
    return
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
    }
  } catch (error) {
    console.warn(
      `Admission portal cache revalidate request failed for school ${schoolCode.toLowerCase()}:`,
      error,
    )
  }
}