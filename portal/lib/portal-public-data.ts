import { cache } from "react"
import { headers } from "next/headers"

import type { PublicPortalSiteResponse } from "@/lib/portal-public-types"

const API_BASE = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"

async function schoolHost(): Promise<string> {
  const headerList = await headers()
  return headerList.get("x-mmk-school-host") ?? headerList.get("host") ?? ""
}

export const getPublicPortalSite = cache(async (): Promise<PublicPortalSiteResponse> => {
  const host = await schoolHost()
  if (!host) {
    throw new Error("Missing school host")
  }
  const response = await fetch(`${API_BASE}/v1/school/portal/public/site`, {
    headers: { "x-mmk-school-host": host },
    next: { revalidate: 300, tags: [`portal-public:${host}`] },
  })
  if (!response.ok) {
    throw new Error(`portal public site ${response.status}`)
  }
  return (await response.json()) as PublicPortalSiteResponse
})

export async function tryGetPublicPortalSite(): Promise<PublicPortalSiteResponse | null> {
  try {
    return await getPublicPortalSite()
  } catch {
    return null
  }
}