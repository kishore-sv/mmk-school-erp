import { randomUUID } from "node:crypto"

import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../../config"
import { getDb } from "../../../db"
import {
  admissionApplicationDocuments,
  admissionApplications,
  schools,
  storageUploads,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { createStorageProvider } from "../../../storage"
import { ApiError } from "../../platform/errors"

const ADMISSION_DOC_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
}

const LIMIT = 10_000_000

export const admissionDocumentIntentSchema = z.object({
  documentKey: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(200),
  contentType: z.enum([
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]),
  contentLength: z.number().int().positive().max(LIMIT),
})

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

async function assertEditableApplication(
  schoolId: string,
  applicationId: string,
  applicantAccountId: string,
  allowedDocumentKeys?: string[],
) {
  const [app] = await getDb()
    .select()
    .from(admissionApplications)
    .where(and(eq(admissionApplications.id, applicationId), eq(admissionApplications.schoolId, schoolId)))
    .limit(1)
  if (!app || app.applicantAccountId !== applicantAccountId) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.")
  }
  const correctionDocs = allowedDocumentKeys
  if (app.status === "draft") {
    return app
  }
  if (app.status === "correction_required" && correctionDocs) {
    return app
  }
  throw new ApiError(409, "INVALID_STATE", "Documents cannot be changed for this application.")
}

export async function initiateAdmissionDocumentUpload(
  school: ResolvedSchool,
  applicantAccountId: string,
  applicationId: string,
  input: z.infer<typeof admissionDocumentIntentSchema>,
  allowedDocumentKeys?: string[],
) {
  await assertEditableApplication(school.id, applicationId, applicantAccountId, allowedDocumentKeys)
  if (allowedDocumentKeys && !allowedDocumentKeys.includes(input.documentKey)) {
    throw new ApiError(403, "FORBIDDEN", "This document cannot be replaced right now.")
  }

  const [schoolRow] = await getDb().select().from(schools).where(eq(schools.id, school.id)).limit(1)
  if (!schoolRow) {
    throw new ApiError(404, "NOT_FOUND", "School not found.")
  }

  const uploadId = randomUUID()
  const ext = ADMISSION_DOC_MIME[input.contentType]
  const objectKey = `tenants/${schoolRow.tenantId}/schools/${school.id}/admissions/applications/${applicationId}/${uploadId}.${ext}`
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )

  await getDb().insert(storageUploads).values({
    id: uploadId,
    schoolId: school.id,
    tenantId: schoolRow.tenantId,
    purpose: "admission_document",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    multipartUploadId: null,
    actorKind: "school_admin",
    actorId: applicantAccountId,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })

  return {
    uploadId,
    uploadUrl: presigned.url,
    headers: presigned.headers,
    expiresAt: presigned.expiresAt,
    objectKey,
  }
}

export async function completeAdmissionDocumentUpload(
  school: ResolvedSchool,
  applicantAccountId: string,
  applicationId: string,
  body: {
    uploadId: string
    documentKey: string
    label: string
  },
  allowedDocumentKeys?: string[],
) {
  const app = await assertEditableApplication(school.id, applicationId, applicantAccountId, allowedDocumentKeys)
  if (allowedDocumentKeys && !allowedDocumentKeys.includes(body.documentKey)) {
    throw new ApiError(403, "FORBIDDEN", "This document cannot be replaced right now.")
  }

  const [row] = await getDb()
    .select()
    .from(storageUploads)
    .where(and(eq(storageUploads.id, body.uploadId), eq(storageUploads.schoolId, school.id)))
    .limit(1)
  if (!row || row.purpose !== "admission_document" || row.actorId !== applicantAccountId) {
    throw new ApiError(404, "NOT_FOUND", "Upload not found.")
  }
  if (row.status !== "pending") {
    throw new ApiError(409, "INVALID_STATE", "Upload already finalized.")
  }

  const storage = createStorageProvider(env)
  const metadata = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  if (!metadata.size || metadata.size > row.contentLength || metadata.size > LIMIT) {
    throw new ApiError(400, "VALIDATION_ERROR", "The uploaded file could not be verified.")
  }

  await getDb()
    .update(storageUploads)
    .set({ status: "completed" })
    .where(eq(storageUploads.id, row.id))

  const db = getDb()
  await db
    .insert(admissionApplicationDocuments)
    .values({
      applicationId,
      schoolId: school.id,
      documentKey: body.documentKey,
      label: body.label,
      storageUploadId: row.id,
    })
    .onConflictDoUpdate({
      target: [admissionApplicationDocuments.applicationId, admissionApplicationDocuments.documentKey],
      set: {
        label: body.label,
        storageUploadId: row.id,
        verificationStatus: "pending",
        uploadedAt: new Date(),
      },
    })

  if (app.status === "correction_required") {
    return { documentKey: body.documentKey, label: body.label }
  }

  return { documentKey: body.documentKey, label: body.label }
}