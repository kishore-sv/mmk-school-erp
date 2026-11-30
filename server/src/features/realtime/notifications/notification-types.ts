import type { NotificationPriority } from "./notification-priorities"

export type NotificationChannelConfig = {
  inApp: boolean
  push: boolean
}

export type NotificationDestinationConfig = {
  type: "route"
  routeKey: string
} | null

export type NotificationTypeDefinition = {
  type: string
  category: string
  priority: NotificationPriority
  icon: string
  title: string
  message: string
  destination: NotificationDestinationConfig
  channels: NotificationChannelConfig
  actionable: boolean
  variables: readonly string[]
}