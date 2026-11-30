import { mobileApi } from "../api/client"
import { connectMobileRealtime } from "../realtime/socket-client"

export type NotificationItem = {
  id: string
  title: string
  body: string
  read: boolean
  createdAt: string
}

export const notificationService = {
  async getUnreadCount(schoolCode: string, accessToken: string): Promise<number> {
    const result = await mobileApi<{ count: number }>("/v1/mobile/portal/realtime/notifications/unread-count", {
      schoolCode,
      accessToken,
    })
    return result.count
  },
  async list(schoolCode: string, accessToken: string): Promise<NotificationItem[]> {
    const result = await mobileApi<{ items: Array<{ id: string; title: string; body: string; readAt: string | null; createdAt: string }> }>(
      "/v1/mobile/portal/realtime/notifications",
      { schoolCode, accessToken },
    )
    return result.items.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      read: Boolean(item.readAt),
      createdAt: item.createdAt,
    }))
  },
  connectRealtime(accessToken: string, schoolCode: string) {
    return connectMobileRealtime({ accessToken, schoolCode })
  },
  async registerPushToken(_schoolCode: string, _accessToken: string, _token: string): Promise<void> {
    /* Expo push token registration wired when EAS/FCM is configured */
  },
}