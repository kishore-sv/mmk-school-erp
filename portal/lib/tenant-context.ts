export type TenantContext = {
  school: {
    status: "active" | "unavailable"
    schoolCode?: string
    name?: string
    logoUrl?: string | null
    bannerUrl?: string | null
  }
}

export async function fetchTenantContext(host: string): Promise<TenantContext | null> {
  if (!host) {
    return null
  }
  const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"
  const response = await fetch(`${target}/v1/school/tenant/context`, {
    headers: { "x-mmk-school-host": host },
    cache: "no-store",
  })
  if (!response.ok) {
    return null
  }
  return (await response.json()) as TenantContext
}

export async function activeSchoolFromHost(host: string) {
  const context = await fetchTenantContext(host)
  if (context?.school?.status !== "active" || !context.school.name) {
    return null
  }
  return {
    name: context.school.name,
    logoUrl: context.school.logoUrl ?? null,
    bannerUrl: context.school.bannerUrl ?? null,
  }
}