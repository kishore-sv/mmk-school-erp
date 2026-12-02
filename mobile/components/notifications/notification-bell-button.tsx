import { Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"

import { notificationBadgeLabel, usePortalInboxOptional } from "../../hooks/use-portal-inbox"
import type { PortalRole } from "../../types/portal"

function notificationsRouteForRole(role: PortalRole): string {
  if (role === "teacher") return "/(teacher)/notifications"
  if (role === "student") return "/(student)/notifications"
  return "/(parent)/notifications"
}

export function NotificationBellButton({ role }: { role: PortalRole }) {
  const inbox = usePortalInboxOptional()
  const count = inbox?.notificationUnreadCount ?? 0
  const badge = notificationBadgeLabel(count)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `Notifications, ${badge} unread` : "Notifications"}
      onPress={() => router.push(notificationsRouteForRole(role) as never)}
      className="h-10 w-10 items-center justify-center"
    >
      <Ionicons name="notifications-outline" size={22} color="#0A0A0A" />
      {badge ? (
        <View className="absolute -right-0.5 -top-0.5 min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1">
          <Text className="text-[10px] font-semibold leading-none text-white">{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  )
}