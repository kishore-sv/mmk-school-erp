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
  attachments?: Array<{
    id: string
    displayName: string
    contentType: string
    contentLength: number
    sortOrder: number
  }>
  footer?: AnnouncementFooterDto
}