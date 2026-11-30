import type {
  announcementAttachments,
  announcementRecipients,
  announcements,
  storageUploads,
} from "../../db/schema"

export type AnnouncementManagementDto = {
  id: string
  scope: "school" | "platform"
  schoolId: string | null
  tenantId: string | null
  title: string
  body: string
  status: typeof announcements.$inferSelect.status
  targeting: typeof announcements.$inferSelect.targeting
  scheduledPublishAt: string | null
  publishedAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  recipientCount?: number
  attachments?: AnnouncementAttachmentDto[]
}

export type AnnouncementFooterDto = {
  enabled: boolean
  bodyText: string | null
  imageUrl: string | null
}

export type AnnouncementInboxDto = {
  id: string
  announcementId: string
  scope: "school" | "platform"
  fromName: string
  title: string
  body: string
  publishedAt: string | null
  readAt: string | null
  createdAt: string
  attachmentCount?: number
  attachments?: AnnouncementAttachmentDto[]
  footer?: AnnouncementFooterDto
}

export type AnnouncementAttachmentDto = {
  id: string
  displayName: string
  contentType: string
  contentLength: number
  sortOrder: number
  downloadUrl?: string
}

export function toManagementDto(row: typeof announcements.$inferSelect): AnnouncementManagementDto {
  return {
    id: row.id,
    scope: row.scope,
    schoolId: row.schoolId,
    tenantId: row.tenantId,
    title: row.title,
    body: row.body,
    status: row.status,
    targeting: row.targeting,
    scheduledPublishAt: row.scheduledPublishAt?.toISOString() ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function toInboxDto(
  recipient: typeof announcementRecipients.$inferSelect,
  announcement: typeof announcements.$inferSelect,
  fromName: string,
): AnnouncementInboxDto {
  return {
    id: recipient.id,
    announcementId: announcement.id,
    scope: announcement.scope,
    fromName,
    title: announcement.title,
    body: announcement.body,
    publishedAt: announcement.publishedAt?.toISOString() ?? null,
    readAt: recipient.readAt?.toISOString() ?? null,
    createdAt: recipient.createdAt.toISOString(),
  }
}

export function toAttachmentDto(
  row: typeof announcementAttachments.$inferSelect,
  upload: typeof storageUploads.$inferSelect,
  downloadUrl?: string,
): AnnouncementAttachmentDto {
  return {
    id: row.id,
    displayName: row.displayName,
    contentType: upload.contentType,
    contentLength: upload.contentLength,
    sortOrder: row.sortOrder,
    downloadUrl,
  }
}