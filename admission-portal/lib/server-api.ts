import { headers } from "next/headers"

const API_BASE = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"

async function schoolHostHeader(): Promise<string> {
  const headerList = await headers()
  return headerList.get("x-mmk-school-host") ?? headerList.get("host") ?? ""
}

function schoolCodeFromHost(host: string): string {
  return host.split(".")[0]?.toLowerCase() ?? host.toLowerCase()
}

const isDev = process.env.NODE_ENV === "development"

export async function serverSchoolApi<T>(path: string): Promise<T> {
  const host = await schoolHostHeader()
  const normalized = path.startsWith("/") ? path : `/${path}`
  const schoolCode = schoolCodeFromHost(host)
  const response = await fetch(`${API_BASE}/v1/school${normalized}`, {
    headers: { "x-mmk-school-host": host },
    ...(isDev
      ? { cache: "no-store" as const }
      : {
          // Cached for fast TTFB; busted on school-admin publish via /api/revalidate (updateTag + revalidatePath).
          next: {
            tags: [`admission-public:${schoolCode}`],
            revalidate: false,
          },
        }),
  })
  if (!response.ok) {
    throw new Error(`Admissions API ${normalized} failed with ${response.status}`)
  }
  return (await response.json()) as T
}