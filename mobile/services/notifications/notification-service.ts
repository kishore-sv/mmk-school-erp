/**
 * Placeholder notification service — delivery is not implemented in this milestone.
 * Future: register Expo push tokens, sync unread counts from backend, handle deep links.
 */

export type NotificationItem = {
  id: string
  title: string
  body: string
  read: boolean
  createdAt: string
}

export const notificationService = {
  async getUnreadCount(): Promise<number | null> {
    return null
  },
  async list(): Promise<NotificationItem[]> {
    return []
  },
  async registerPushToken(_token: string): Promise<void> {
    /* future */
  },
}