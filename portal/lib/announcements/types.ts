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
  attachments?: Array<{
    id: string
    displayName: string
    contentType: string
    contentLength: number
    sortOrder: number
  }>
}