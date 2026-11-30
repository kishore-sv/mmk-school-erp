export type AnnouncementAudience =
  | "school_admin"
  | "portal_teacher"
  | "portal_parent"
  | "portal_student"

export type AnnouncementTargeting = {
  schoolMode?: "all_active" | "selected"
  schoolIds?: string[]
  audiences: AnnouncementAudience[]
  classSections?: Array<{ gradeId: string; sectionId: string }>
}

export type AnnouncementAttachmentDto = {
  id: string
  displayName: string
  contentType: string
  contentLength: number
  sortOrder: number
}

export type AnnouncementManagementDto = {
  id: string
  scope: "school" | "platform"
  schoolId: string | null
  title: string
  body: string
  status: "draft" | "scheduled" | "published" | "archived"
  targeting: AnnouncementTargeting
  scheduledPublishAt: string | null
  publishedAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  recipientCount?: number
  attachments?: AnnouncementAttachmentDto[]
}

export type AnnouncementInboxDto = {
  id: string
  announcementId: string
  scope: "school" | "platform"
  title: string
  body: string
  publishedAt: string | null
  readAt: string | null
  createdAt: string
  attachmentCount?: number
  attachments?: AnnouncementAttachmentDto[]
}