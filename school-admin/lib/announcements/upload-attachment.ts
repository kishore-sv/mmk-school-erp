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

export async function uploadAnnouncementAttachment(announcementId: string, file: File) {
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
  const uploaded = await fetch(started.presigned.url, {
    method: "PUT",
    headers: started.presigned.headers ?? { "content-type": file.type },
    body: file,
  })
  if (!uploaded.ok) {
    throw new Error("The file could not be uploaded.")
  }
  await completeAttachmentUpload(announcementId, started.uploadId)
  const attached = await attachUploadToAnnouncement(announcementId, started.uploadId, file.name)
  return attached.item
}