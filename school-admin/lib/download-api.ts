const CSRF = "mmk_school_csrf"

function readCsrf(): string | undefined {
  const csrf = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${CSRF}=`))
    ?.slice(`${CSRF}=`.length)
  return csrf ? decodeURIComponent(csrf) : undefined
}

function filenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) {
    return fallback
  }
  const match = /filename="([^"]+)"/i.exec(header)
  return match?.[1] ?? fallback
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export async function downloadSchoolGet(path: string, fallbackName: string) {
  const response = await fetch(`/api/v1/school${path}`, { credentials: "include" })
  if (!response.ok) {
    throw new Error("Download failed.")
  }
  const blob = await response.blob()
  triggerBrowserDownload(blob, filenameFromDisposition(response.headers.get("content-disposition"), fallbackName))
}

export async function downloadSchoolPost(path: string, body: unknown, fallbackName: string) {
  const headers = new Headers({ "content-type": "application/json" })
  const csrf = readCsrf()
  if (csrf) {
    headers.set("x-csrf-token", csrf)
  }
  const response = await fetch(`/api/v1/school${path}`, {
    method: "POST",
    credentials: "include",
    headers,
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null
    throw new Error(payload?.error?.message ?? "Download failed.")
  }
  const blob = await response.blob()
  triggerBrowserDownload(blob, filenameFromDisposition(response.headers.get("content-disposition"), fallbackName))
}

export async function uploadSchoolImport<T>(path: string, file: File): Promise<T> {
  const form = new FormData()
  form.append("file", file)
  const headers = new Headers()
  const csrf = readCsrf()
  if (csrf) {
    headers.set("x-csrf-token", csrf)
  }
  const response = await fetch(`/api/v1/school${path}`, {
    method: "POST",
    credentials: "include",
    headers,
    body: form,
  })
  const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } & T
  if (!response.ok) {
    throw new Error(payload?.error?.message ?? "Upload failed.")
  }
  return payload as T
}