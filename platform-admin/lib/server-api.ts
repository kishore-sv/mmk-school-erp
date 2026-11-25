import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"

export class ServerApiError extends Error {
  status: number

  constructor(status: number) {
    super("The platform API request failed.")
    this.status = status
  }
}

async function tryRefresh(cookieHeader: string): Promise<{ ok: boolean; cookies: string }> {
  const csrf = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("mmk_platform_csrf="))
    ?.slice("mmk_platform_csrf=".length)
  if (!csrf) {
    return { ok: false, cookies: cookieHeader }
  }
  const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"
  const headerList = await headers()
  try {
    const response = await fetch(`${target}/v1/platform/auth/refresh`, {
      method: "POST",
      headers: {
        cookie: cookieHeader,
        origin: headerList.get("origin") ?? headerList.get("x-forwarded-host") ?? "http://localhost:3000",
        "x-csrf-token": decodeURIComponent(csrf),
      },
      cache: "no-store",
    })
    if (!response.ok) {
      return { ok: false, cookies: cookieHeader }
    }
    const setCookies =
      typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : []
    const jar = Object.fromEntries(
      cookieHeader
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const idx = part.indexOf("=")
          return idx === -1 ? [part, ""] : [part.slice(0, idx), part.slice(idx + 1)]
        }),
    )
    for (const line of setCookies) {
      for (const name of ["mmk_platform_access", "mmk_platform_refresh", "mmk_platform_csrf"]) {
        const prefix = `${name}=`
        if (line.startsWith(prefix)) {
          const end = line.indexOf(";")
          jar[name] = end === -1 ? line.slice(prefix.length) : line.slice(prefix.length, end)
        }
      }
    }
    return {
      ok: true,
      cookies: Object.entries(jar)
        .map(([name, value]) => `${name}=${value}`)
        .join("; "),
    }
  } catch {
    return { ok: false, cookies: cookieHeader }
  }
}

export async function serverApi<T>(path: string): Promise<T> {
  const jar = await cookies()
  let cookieHeader = jar.toString()
  const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"

  const fetchApi = (cookiesValue: string) =>
    fetch(`${target}/v1/platform${path}`, {
      headers: { cookie: cookiesValue },
      cache: "no-store",
    })

  let response = await fetchApi(cookieHeader)

  if (response.status === 401 && !path.startsWith("/auth/")) {
    const refreshed = await tryRefresh(cookieHeader)
    if (refreshed.ok) {
      cookieHeader = refreshed.cookies
      response = await fetchApi(cookieHeader)
    }
  }

  if (response.status === 401) {
    redirect("/login?expired=1")
  }
  if (response.status === 403) {
    const body = (await response.json().catch(() => null)) as {
      error?: { code?: string }
    } | null
    if (body?.error?.code === "PASSWORD_CHANGE_REQUIRED") {
      const pathname = (await headers()).get("x-mmk-pathname") ?? ""
      if (pathname !== "/account/password") {
        redirect("/account/password")
      }
    }
  }
  if (!response.ok) {
    throw new ServerApiError(response.status)
  }
  return (await response.json()) as T
}