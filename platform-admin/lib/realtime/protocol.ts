export type NotificationDto = {
  id: string
  title: string
  body: string
  readAt: string | null
  createdAt: string
  metadata: Record<string, unknown>
  type?: string
  category?: string
  priority?: string
  iconKey?: string
  actionKey?: string | null
}