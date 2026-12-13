import { and, eq } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import {
  admissionApplicationDocuments,
  admissionApplications,
  storageUploads,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { createStorageProvider } from "../../../storage"
import { ApiError } from "../../platform/errors"

export async function presignedApplicationDocumentDownload(
  school: ResolvedSchool,
  applicationId: string,
  documentId: string,
) {
  const db = getDb()
  const [row] = await db
    .select({
      doc: admissionApplicationDocuments,
      upload: storageUploads,
      app: admissionApplications,
    })
    .from(admissionApplicationDocuments)
    .innerJoin(admissionApplications, eq(admissionApplications.id, admissionApplicationDocuments.applicationId))
    .innerJoin(storageUploads, eq(storageUploads.id, admissionApplicationDocuments.storageUploadId))
    .where(
      and(
        eq(admissionApplicationDocuments.id, documentId),
        eq(admissionApplicationDocuments.applicationId, applicationId),
        eq(admissionApplicationDocuments.schoolId, school.id),
      ),
    )
    .limit(1)
  if (!row || row.app.schoolId !== school.id) {
    throw new ApiError(404, "NOT_FOUND", "Document not found.")
  }
  if (row.upload.status !== "completed") {
    throw new ApiError(409, "INVALID_STATE", "This document upload is not complete.")
  }
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedDownloadUrl({
    bucket: env.STORAGE_BUCKET,
    key: row.upload.objectKey,
  })
  return {
    url: presigned.url,
    expiresAt: presigned.expiresAt,
    fileName: row.doc.label,
    contentType: row.upload.contentType,
  }
}

export async function updateDocumentVerification(
  school: ResolvedSchool,
  applicationId: string,
  documentId: string,
  status: "pending" | "verified" | "rejected",
) {
  const db = getDb()
  const [updated] = await db
    .update(admissionApplicationDocuments)
    .set({ verificationStatus: status })
    .where(
      and(
        eq(admissionApplicationDocuments.id, documentId),
        eq(admissionApplicationDocuments.applicationId, applicationId),
        eq(admissionApplicationDocuments.schoolId, school.id),
      ),
    )
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Document not found.")
  }
  return updated
}