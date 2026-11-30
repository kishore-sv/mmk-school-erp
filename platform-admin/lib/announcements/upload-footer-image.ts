import { completeFooterImageUpload, footerImageUploadIntent } from "./api"

const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp"])
const MAX = 2_000_000

export async function uploadAnnouncementFooterImage(file: File) {
  if (!ALLOWED.has(file.type)) {
    throw new Error("Use a PNG, JPEG, or WebP image.")
  }
  if (file.size > MAX) {
    throw new Error("Footer images must be 2 MB or smaller.")
  }
  const started = await footerImageUploadIntent({ contentType: file.type, contentLength: file.size })
  const uploaded = await fetch(started.presigned.url, {
    method: "PUT",
    headers: started.presigned.headers ?? { "content-type": file.type },
    body: file,
  })
  if (!uploaded.ok) {
    throw new Error("The image could not be uploaded.")
  }
  await completeFooterImageUpload(started.uploadId)
  return started.uploadId
}