import { and, desc, eq, isNull } from "drizzle-orm"

import { getDb } from "../../../db"
import { adminEmailSenders } from "../../../db/schema"
import { insertAudit } from "../audit/audit.repository"
import { ApiError } from "../errors"
import type { createSenderSchema, updateSenderSchema } from "./admin-email.schemas"
import { assertDomainCanSend } from "./domains.service"
import type { z } from "zod"

function formatSender(row: typeof adminEmailSenders.$inferSelect) {
  return {
    id: row.id,
    displayName: row.displayName,
    emailAddress: row.emailAddress,
    domain: row.domain,
    replyTo: row.replyTo,
    isDefault: row.isDefault,
    isActive: row.isActive,
    verificationStatus: row.verificationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    archivedAt: row.archivedAt?.toISOString() ?? null,
  }
}

function parseEmailDomain(email: string): string {
  const at = email.lastIndexOf("@")
  if (at < 1) {
    throw new ApiError(400, "VALIDATION_ERROR", "Enter a valid email address.")
  }
  return email.slice(at + 1).toLowerCase()
}

export async function listSenders(includeInactive: boolean) {
  const filters = [isNull(adminEmailSenders.archivedAt)]
  if (!includeInactive) {
    filters.push(eq(adminEmailSenders.isActive, true))
  }
  const rows = await getDb()
    .select()
    .from(adminEmailSenders)
    .where(and(...filters))
    .orderBy(desc(adminEmailSenders.isDefault), adminEmailSenders.displayName)
  return rows.map(formatSender)
}

export async function getActiveSender(senderId: string) {
  const [row] = await getDb()
    .select()
    .from(adminEmailSenders)
    .where(
      and(
        eq(adminEmailSenders.id, senderId),
        eq(adminEmailSenders.isActive, true),
        isNull(adminEmailSenders.archivedAt),
      ),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Sender not found or inactive.")
  }
  return row
}

export async function createSender(
  adminId: string,
  input: z.infer<typeof createSenderSchema>,
  auditMeta: { ipAddress?: string | null; userAgent?: string | null },
) {
  const email = input.emailAddress.trim().toLowerCase()
  const domain = input.domain.trim().toLowerCase()
  const emailDomain = parseEmailDomain(email)
  if (emailDomain !== domain) {
    throw new ApiError(400, "VALIDATION_ERROR", "Email address must match the selected domain.")
  }
  const domainInfo = await assertDomainCanSend(domain)

  const db = getDb()
  if (input.isDefault) {
    await db
      .update(adminEmailSenders)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(isNull(adminEmailSenders.archivedAt))
  }

  const [row] = await db
    .insert(adminEmailSenders)
    .values({
      displayName: input.displayName.trim(),
      emailAddress: email,
      domain,
      replyTo: input.replyTo?.trim() || null,
      isDefault: input.isDefault ?? false,
      isActive: input.isActive ?? true,
      verificationStatus: domainInfo.status === "verified" ? "verified" : domainInfo.status,
      createdBy: adminId,
      updatedBy: adminId,
    })
    .returning()

  if (!row) {
    throw new ApiError(500, "INTERNAL", "Could not save sender.")
  }

  await insertAudit(db, {
    actorAdminId: adminId,
    action: "platform_admin.email.sender_create",
    entityType: "admin_email_sender",
    entityId: row.id,
    afterData: formatSender(row),
    ipAddress: auditMeta.ipAddress,
    userAgent: auditMeta.userAgent,
  })

  return formatSender(row)
}

export async function updateSender(
  adminId: string,
  senderId: string,
  input: z.infer<typeof updateSenderSchema>,
  auditMeta: { ipAddress?: string | null; userAgent?: string | null },
) {
  const [existing] = await getDb()
    .select()
    .from(adminEmailSenders)
    .where(and(eq(adminEmailSenders.id, senderId), isNull(adminEmailSenders.archivedAt)))
    .limit(1)
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Sender not found.")
  }

  const nextEmail = (input.emailAddress ?? existing.emailAddress).trim().toLowerCase()
  const nextDomain = (input.domain ?? existing.domain).trim().toLowerCase()
  if (parseEmailDomain(nextEmail) !== nextDomain) {
    throw new ApiError(400, "VALIDATION_ERROR", "Email address must match the selected domain.")
  }
  let verificationStatus = existing.verificationStatus
  if (input.domain || input.emailAddress) {
    const domainInfo = await assertDomainCanSend(nextDomain)
    verificationStatus = domainInfo.status === "verified" ? "verified" : domainInfo.status
  }

  const db = getDb()
  if (input.isDefault) {
    await db
      .update(adminEmailSenders)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(isNull(adminEmailSenders.archivedAt))
  }

  const [row] = await db
    .update(adminEmailSenders)
    .set({
      displayName: input.displayName?.trim() ?? existing.displayName,
      emailAddress: nextEmail,
      domain: nextDomain,
      replyTo: input.replyTo !== undefined ? input.replyTo?.trim() || null : existing.replyTo,
      isDefault: input.isDefault ?? existing.isDefault,
      isActive: input.isActive ?? existing.isActive,
      verificationStatus,
      updatedBy: adminId,
      updatedAt: new Date(),
    })
    .where(eq(adminEmailSenders.id, senderId))
    .returning()

  await insertAudit(db, {
    actorAdminId: adminId,
    action: "platform_admin.email.sender_update",
    entityType: "admin_email_sender",
    entityId: senderId,
    beforeData: formatSender(existing),
    afterData: row ? formatSender(row) : null,
    ipAddress: auditMeta.ipAddress,
    userAgent: auditMeta.userAgent,
  })

  if (!row) {
    throw new ApiError(500, "INTERNAL", "Could not update sender.")
  }
  return formatSender(row)
}

export async function setDefaultSender(
  adminId: string,
  senderId: string,
  auditMeta: { ipAddress?: string | null; userAgent?: string | null },
) {
  await getActiveSender(senderId)
  const db = getDb()
  await db
    .update(adminEmailSenders)
    .set({ isDefault: false, updatedAt: new Date() })
    .where(isNull(adminEmailSenders.archivedAt))
  const [row] = await db
    .update(adminEmailSenders)
    .set({ isDefault: true, updatedBy: adminId, updatedAt: new Date() })
    .where(eq(adminEmailSenders.id, senderId))
    .returning()
  await insertAudit(db, {
    actorAdminId: adminId,
    action: "platform_admin.email.sender_set_default",
    entityType: "admin_email_sender",
    entityId: senderId,
    ipAddress: auditMeta.ipAddress,
    userAgent: auditMeta.userAgent,
  })
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Sender not found.")
  }
  return formatSender(row)
}

export async function setSenderActive(
  adminId: string,
  senderId: string,
  active: boolean,
  auditMeta: { ipAddress?: string | null; userAgent?: string | null },
) {
  const [row] = await getDb()
    .update(adminEmailSenders)
    .set({ isActive: active, updatedBy: adminId, updatedAt: new Date() })
    .where(and(eq(adminEmailSenders.id, senderId), isNull(adminEmailSenders.archivedAt)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Sender not found.")
  }
  await insertAudit(getDb(), {
    actorAdminId: adminId,
    action: active ? "platform_admin.email.sender_activate" : "platform_admin.email.sender_deactivate",
    entityType: "admin_email_sender",
    entityId: senderId,
    ipAddress: auditMeta.ipAddress,
    userAgent: auditMeta.userAgent,
  })
  return formatSender(row)
}

export function fromHeader(sender: typeof adminEmailSenders.$inferSelect): string {
  return `${sender.displayName} <${sender.emailAddress}>`
}