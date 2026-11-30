/**
 * Prefer setting server STORAGE_ENDPOINT to your reachable MinIO URL (e.g. VS Code
 * dev tunnel). Presigned URLs are signed for that host — client-side rewrites break
 * the signature.
 *
 * EXPO_PUBLIC_STORAGE_BASE_URL is a dev fallback when the API still returns
 * http://127.0.0.1:9000/... URLs; it only helps for non-presigned public URLs.
 */
function isPresignedObjectUrl(url: string): boolean {
  return /[?&]X-Amz-Signature=/i.test(url)
}

export function resolveAssetUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null

  if (isPresignedObjectUrl(url)) {
    return url
  }

  const rewriteBase = process.env.EXPO_PUBLIC_STORAGE_BASE_URL?.trim().replace(/\/$/, "")
  if (!rewriteBase) return url

  try {
    const parsed = new URL(url)
    const local =
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "0.0.0.0"
    if (!local) return url

    const base = new URL(rewriteBase)
    parsed.protocol = base.protocol
    parsed.hostname = base.hostname
    parsed.port = base.port
    return parsed.toString()
  } catch {
    return url
  }
}