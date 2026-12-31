import { completeTeacherHomeworkAttachment, teacherHomeworkAttachmentIntent } from "./api"

const ALLOWED = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
])

const MAX_BYTES = 8_000_000
export const HOMEWORK_ATTACHMENT_MAX_FILES = 10

function assertFileAllowed(file: File) {
  if (!ALLOWED.has(file.type)) {
    throw new Error(`“${file.name}” is not allowed. Use PDF or image files (PNG, JPEG, WebP).`)
  }
  if (file.size > MAX_BYTES) {
    throw new Error(`“${file.name}” exceeds the 8 MB limit.`)
  }
}

export async function uploadTeacherHomeworkAttachment(homeworkId: string, file: File) {
  assertFileAllowed(file)
  const started = await teacherHomeworkAttachmentIntent(homeworkId, {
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
  return completeTeacherHomeworkAttachment(homeworkId, started.uploadId, file.name)
}

export async function uploadTeacherHomeworkAttachments(homeworkId: string, files: File[]) {
  if (files.length === 0) {
    return []
  }
  if (files.length > HOMEWORK_ATTACHMENT_MAX_FILES) {
    throw new Error(`You can attach up to ${HOMEWORK_ATTACHMENT_MAX_FILES} files at a time.`)
  }
  for (const file of files) {
    assertFileAllowed(file)
  }
  const results = []
  for (const file of files) {
    results.push(await uploadTeacherHomeworkAttachment(homeworkId, file))
  }
  return results
}

export const HOMEWORK_ATTACHMENT_ACCEPT = "application/pdf,image/png,image/jpeg,image/webp"