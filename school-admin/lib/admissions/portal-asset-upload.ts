import { api } from "@/lib/api"

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"])
const VIDEO_TYPES = new Set(["video/mp4", "video/webm"])
const MAX_IMAGE_BYTES = 8_000_000
const MAX_VIDEO_BYTES = 50_000_000

export type PortalMediaUploadOptions = {
  category?: string
  caption?: string
  altText?: string
  mediaKind?: "image" | "video"
}

export async function uploadPortalWebsiteMedia(file: File, options?: PortalMediaUploadOptions) {
  const mediaKind = options?.mediaKind ?? (file.type.startsWith("video/") ? "video" : "image")
  const allowed = mediaKind === "video" ? VIDEO_TYPES : IMAGE_TYPES
  const maxBytes = mediaKind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES

  if (!allowed.has(file.type)) {
    throw new Error(
      mediaKind === "video" ? "Choose an MP4 or WebM video." : "Choose a PNG, JPEG, or WebP image.",
    )
  }
  if (file.size > maxBytes) {
    throw new Error(
      mediaKind === "video" ? "Video must be 50 MB or smaller." : "Image must be 8 MB or smaller.",
    )
  }

  const category = options?.category ?? (mediaKind === "image" ? "gallery" : "")

  const started = await api<{
    uploadId: string
    objectKey: string
    presigned: { url: string; headers?: Record<string, string> } | null
    multipart: boolean
  }>("/admission-portal-builder/website/media/uploads/intent", {
    method: "POST",
    body: JSON.stringify({
      contentType: file.type,
      contentLength: file.size,
      mediaKind,
      category,
    }),
  })

  if (!started.presigned || started.multipart) {
    throw new Error("This upload could not be started. Try a smaller file.")
  }

  const put = await fetch(started.presigned.url, {
    method: "PUT",
    headers: started.presigned.headers,
    body: file,
  })
  if (!put.ok) {
    throw new Error("The file could not be saved to storage.")
  }

  return api<{ objectKey: string; mediaId: string | null }>(
    `/admission-portal-builder/website/media/uploads/${started.uploadId}/complete`,
    {
      method: "POST",
      body: JSON.stringify({
        category,
        mediaKind,
        ...(options?.caption?.trim() ? { caption: options.caption.trim() } : {}),
        ...(options?.altText?.trim() ? { altText: options.altText.trim() } : {}),
      }),
    },
  )
}

export async function uploadPortalWebsiteImage(file: File, options?: Pick<PortalMediaUploadOptions, "category">) {
  return uploadPortalWebsiteMedia(file, { ...options, mediaKind: "image", category: options?.category ?? "hero" })
}