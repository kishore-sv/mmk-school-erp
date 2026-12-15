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
    await fetch(baseUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ schoolCode: schoolCode.toLowerCase(), publicationVersion }),
    })
  } catch {
    // Cache invalidation is best-effort; publication already committed.
  }
}