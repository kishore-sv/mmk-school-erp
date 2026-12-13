import { randomUUID } from "node:crypto"

import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { schools, storageUploads } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { createStorageProvider } from "../../../storage"
import { ApiError } from "../../platform/errors"
import { enquiryUploadCompleteSchema, enquiryUploadIntentSchema } from "./admission-enquiries.schemas"

const MIME_EXT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
}

function magicOk(contentType: string, bytes: Uint8Array): boolean {
  if (contentType === "application/pdf") {
    return bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46
  }
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (contentType === "image/png") {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  }
  if (contentType === "application/msword") {
    return bytes.length >= 8 && bytes[0] === 0xd0 && bytes[1] === 0xcf
  }
  if (contentType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    return bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b
  }
  return true
}

async function schoolRow(schoolId: string) {
  const [row] = await getDb().select().from(schools).where(eq(schools.id, schoolId)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "School not found.")
  }
  return row
}

export async function initiateEnquiryAttachmentUpload(
  school: ResolvedSchool,
  actorId: string,
  scope: "applicant" | "public",
  input: z.infer<typeof enquiryUploadIntentSchema>,
) {
  const schoolData = await schoolRow(school.id)
  const uploadId = randomUUID()
  const ext = MIME_EXT[input.contentType]
  const objectKey = `tenants/${schoolData.tenantId}/schools/${school.id}/admissions/enquiries/${scope}/${uploadId}.${ext}`
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )

  await getDb().insert(storageUploads).values({
    id: uploadId,
    schoolId: school.id,
    tenantId: schoolData.tenantId,
    purpose: "admission_enquiry_attachment",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    multipartUploadId: null,
    actorKind: "school_admin",
    actorId,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })

  return {
    uploadId,
    uploadUrl: presigned.url,
    headers: presigned.headers,
    expiresAt: presigned.expiresAt,
  }
}

export async function completeEnquiryAttachmentUpload(
  school: ResolvedSchool,
  actorId: string,
  body: z.infer<typeof enquiryUploadCompleteSchema>,
) {
  const [row] = await getDb()
    .select()
    .from(storageUploads)
    .where(and(eq(storageUploads.id, body.uploadId), eq(storageUploads.schoolId, school.id)))
    .limit(1)
  if (!row || row.purpose !== "admission_enquiry_attachment") {
    throw new ApiError(404, "NOT_FOUND", "Upload not found.")
  }
  if (row.actorId !== actorId) {
    throw new ApiError(403, "FORBIDDEN", "This upload belongs to another session.")
  }
  if (row.status !== "pending") {
    return { uploadId: row.id, ok: true as const }
  }

  const storage = createStorageProvider(env)
  const metadata = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  if (!metadata.size || metadata.size > row.contentLength) {
    throw new ApiError(400, "VALIDATION_ERROR", "The uploaded file could not be verified.")
  }
  const bytes = await storage.downloadObject({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  const prefix = bytes.subarray(0, Math.min(bytes.length, 32))
  if (!magicOk(row.contentType, prefix)) {
    throw new ApiError(400, "INVALID_FILE", "File content does not match the declared type.")
  }

  await getDb()
    .update(storageUploads)
    .set({ status: "completed", completedAt: new Date(), contentLength: metadata.size })
    .where(eq(storageUploads.id, row.id))

  return { uploadId: row.id, ok: true as const }
}

export async function assertCompletedEnquiryUpload(schoolId: string, uploadId: string, actorId: string) {
  const [row] = await getDb()
    .select()
    .from(storageUploads)
    .where(and(eq(storageUploads.id, uploadId), eq(storageUploads.schoolId, schoolId)))
    .limit(1)
  if (!row || row.purpose !== "admission_enquiry_attachment" || row.status !== "completed") {
    throw new ApiError(400, "INVALID_ATTACHMENT", "Attachment upload is missing or not completed.")
  }
  if (row.actorId !== actorId) {
    throw new ApiError(403, "FORBIDDEN", "Invalid attachment.")
  }
  return row
}

export async function presignedEnquiryMessageAttachmentDownload(
  school: ResolvedSchool,
  enquiryId: string,
  messageId: string,
  options: { allowApplicantId?: string } = {},
) {
  const db = getDb()
  const { admissionEnquiries, admissionEnquiryMessages } = await import("../../../db/schema")
  const [enquiry] = await db
    .select()
    .from(admissionEnquiries)
    .where(and(eq(admissionEnquiries.id, enquiryId), eq(admissionEnquiries.schoolId, school.id)))
    .limit(1)
  if (!enquiry) {
    throw new ApiError(404, "NOT_FOUND", "Enquiry not found.")
  }
  if (options.allowApplicantId) {
    if (enquiry.applicantAccountId !== options.allowApplicantId) {
      throw new ApiError(404, "NOT_FOUND", "Enquiry not found.")
    }
  }

  const [message] = await db
    .select()
    .from(admissionEnquiryMessages)
    .where(
      and(
        eq(admissionEnquiryMessages.id, messageId),
        eq(admissionEnquiryMessages.enquiryId, enquiryId),
        eq(admissionEnquiryMessages.isInternal, false),
      ),
    )
    .limit(1)
  if (!message?.attachmentUploadId) {
    throw new ApiError(404, "NOT_FOUND", "Attachment not found.")
  }

  const [upload] = await db
    .select()
    .from(storageUploads)
    .where(and(eq(storageUploads.id, message.attachmentUploadId), eq(storageUploads.schoolId, school.id)))
    .limit(1)
  if (!upload || upload.status !== "completed") {
    throw new ApiError(404, "NOT_FOUND", "Attachment not found.")
  }

  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedDownloadUrl({
    bucket: env.STORAGE_BUCKET,
    key: upload.objectKey,
  })
  return {
    url: presigned.url,
    expiresAt: presigned.expiresAt,
    fileName: `enquiry-attachment.${MIME_EXT[upload.contentType] ?? "bin"}`,
    contentType: upload.contentType,
  }
}