import { notifyError } from "@/lib/notify"
import { attachUploadToAnnouncement, attachmentUploadIntent, completeAttachmentUpload } from "./api"

const ALLOWED = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
])

const MAX = 15_000_000

export async function uploadAnnouncementAttachment(
  announcementId: string,
  file: File,
  onProgress?: (percent: number) => void,
) {
  if (!ALLOWED.has(file.type)) {
    throw new Error("This file type is not allowed.")
  }
  if (file.size > MAX) {
    throw new Error("Each attachment must be 15 MB or smaller.")
  }
  const started = await attachmentUploadIntent(announcementId, {
    contentType: file.type,
    contentLength: file.size,
    displayName: file.name,
  })
  onProgress?.(10)
  const uploaded = await fetch(started.presigned.url, {
    method: "PUT",
    headers: started.presigned.headers ?? { "content-type": file.type },
    body: file,
  })
  if (!uploaded.ok) {
    throw new Error("The file could not be uploaded.")
  }
  onProgress?.(70)
  await completeAttachmentUpload(announcementId, started.uploadId)
  onProgress?.(85)
  const attached = await attachUploadToAnnouncement(announcementId, started.uploadId, file.name)
  onProgress?.(100)
  return attached.item
}

export function friendlyUploadError(caught: unknown): string {
  if (caught instanceof Error) {
    return caught.message
  }
  notifyError("Upload failed", "Try again with a supported file.")
  return "Upload failed."
}