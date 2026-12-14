import { headers } from "next/headers"

const API_BASE = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"

async function schoolHostHeader(): Promise<string> {
  const headerList = await headers()
  return headerList.get("x-mmk-school-host") ?? headerList.get("host") ?? ""
}

export async function serverSchoolApi<T>(path: string, init?: RequestInit): Promise<T> {
  const host = await schoolHostHeader()
  const normalized = path.startsWith("/") ? path : `/${path}`
  const response = await fetch(`${API_BASE}/v1/school${normalized}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      "x-mmk-school-host": host,
    },
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(`School API ${normalized} failed with ${response.status}`)
  }
  return (await response.json()) as T
}