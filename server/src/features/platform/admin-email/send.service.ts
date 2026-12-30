import { eq } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import { adminComposedEmails, adminEmailAttachments, adminEmailDrafts } from "../../../db/schema"
import { enqueueEmail } from "../../../queue/email-queue"
import { insertAudit } from "../audit/audit.repository"
import { ApiError } from "../errors"
import { ADMIN_EMAIL_JOB_TYPE } from "./admin-email.constants"
import type { composeSendSchema } from "./admin-email.schemas"
import { assertAttachmentUploadsReady } from "./attachments-upload.service"
import { assertNoHeaderInjection, htmlToPlainText, sanitizeEmailHtml } from "./html-sanitize"
import { fromHeader, getActiveSender } from "./senders.service"

export async function sendComposedEmail(
  adminId: string,
  input: z.infer<typeof composeSendSchema>,
  idempotencyKey: string,
  auditMeta: { ipAddress?: string | null; userAgent?: string | null },
) {
  const sender = await getActiveSender(input.senderId)
  if (sender.verificationStatus !== "verified") {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "This sender is not verified for sending. Choose a verified sender or update domain verification in Resend.",
    )
  }
  if (sender.emailAddress.split("@")[1]?.toLowerCase() !== sender.domain.toLowerCase()) {
    throw new ApiError(400, "VALIDATION_ERROR", "Sender configuration is invalid.")
  }

  assertNoHeaderInjection(input.subject, "Subject")
  if (input.replyTo) {
    assertNoHeaderInjection(input.replyTo, "Reply-To")
  }

  const to = [...new Set(input.to.map((e: string) => e.trim().toLowerCase()))]
  const cc = [...new Set((input.cc ?? []).map((e: string) => e.trim().toLowerCase()))]
  const bcc = [...new Set((input.bcc ?? []).map((e: string) => e.trim().toLowerCase()))]
  const htmlBody = sanitizeEmailHtml(input.htmlBody)
  const textBody = input.textBody?.trim() ? input.textBody.trim() : htmlToPlainText(htmlBody)
  const replyTo = (input.replyTo?.trim() || sender.replyTo?.trim() || undefined) ?? undefined

  const uploadIds = (input.attachmentUploadIds ?? []).filter(
    (id) => id.length > 0 && !id.startsWith("pending-"),
  )
  const attachments = await assertAttachmentUploadsReady(adminId, uploadIds)

  const db = getDb()
  const [composed] = await db
    .insert(adminComposedEmails)
    .values({
      senderId: sender.id,
      fromDisplayName: sender.displayName,
      fromAddress: sender.emailAddress,
      toAddresses: to,
      ccAddresses: cc,
      bccAddresses: bcc,
      replyTo: replyTo ?? null,
      subject: input.subject.trim(),
      htmlBody,
      textBody,
      status: "queued",
      createdBy: adminId,
      queuedAt: new Date(),
    })
    .returning()

  if (!composed) {
    throw new ApiError(500, "INTERNAL", "Could not save email.")
  }

  for (const file of attachments) {
    await db.insert(adminEmailAttachments).values({
      composedEmailId: composed.id,
      storageUploadId: file.uploadId,
      originalFilename: file.fileName,
      mimeType: file.mimeType,
      fileSize: file.fileSize,
    })
  }

  const primary = to[0]
  if (!primary) {
    throw new ApiError(400, "VALIDATION_ERROR", "Add at least one recipient.")
  }
  const restTo = to.slice(1)
  const jobId = await enqueueEmail({
    priority: "normal",
    jobType: ADMIN_EMAIL_JOB_TYPE,
    to: primary,
    toList: restTo.length ? restTo : undefined,
    subject: composed.subject,
    text: textBody,
    html: htmlBody,
    idempotencyKey,
    correlationId: composed.id,
    from: fromHeader(sender),
    replyTo,
    cc: cc.length ? cc : undefined,
    bcc: bcc.length ? bcc : undefined,
    composeOptions: { skipTransactionalWrap: true, composedEmailId: composed.id },
    attachmentUploadIds: attachments.map((a) => a.uploadId),
  })

  if (!jobId) {
    throw new ApiError(500, "INTERNAL", "Could not queue email.")
  }

  await db
    .update(adminComposedEmails)
    .set({ emailJobId: jobId, updatedAt: new Date() })
    .where(eq(adminComposedEmails.id, composed.id))

  if (input.draftId) {
    await db.delete(adminEmailDrafts).where(eq(adminEmailDrafts.id, input.draftId))
  }

  await insertAudit(db, {
    actorAdminId: adminId,
    action: "platform_admin.email.send",
    entityType: "admin_composed_email",
    entityId: composed.id,
    afterData: {
      subject: composed.subject,
      to,
      cc,
      bccCount: bcc.length,
      attachmentCount: attachments.length,
      emailJobId: jobId,
    },
    ipAddress: auditMeta.ipAddress,
    userAgent: auditMeta.userAgent,
    correlationId: composed.id,
  })

  return { composedEmailId: composed.id, emailJobId: jobId, status: "queued" as const }
}