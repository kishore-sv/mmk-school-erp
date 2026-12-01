import type { ReactNode } from "react"
import { Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"

import { formatNotificationTimestamp, resolveNotificationVisual } from "../../lib/notification-visual"

export type NotificationListItemProps = {
  title: string
  body: string
  createdAt: string
  readAt?: string | null
  type?: string | null
  iconKey?: string | null
  category?: string | null
  trailing?: ReactNode
  onPress?: () => void
}

export function NotificationListItem({
  title,
  body,
  createdAt,
  readAt,
  type,
  iconKey,
  category,
  trailing,
  onPress,
}: NotificationListItemProps) {
  const visual = resolveNotificationVisual({ type, iconKey, category })
  const unread = !readAt

  const inner = (
    <>
      <View className="relative h-10 w-10 shrink-0">
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: visual.bg }}
        >
          <Ionicons name={visual.ionName} size={20} color={visual.fg} />
        </View>
        {unread ? (
          <View
            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-500"
          />
        ) : null}
      </View>
      <View className="min-w-0 flex-1">
        <Text
          className={`text-sm font-medium leading-snug ${unread ? "text-foreground" : "text-muted-foreground"}`}
          numberOfLines={2}
        >
          {title}
        </Text>
        <Text className="mt-0.5 text-xs leading-relaxed text-muted-foreground" numberOfLines={2}>
          {body}
        </Text>
        <Text className="mt-1 text-[11px] text-muted-foreground">{formatNotificationTimestamp(createdAt)}</Text>
      </View>
      {trailing ? <View className="shrink-0 self-center">{trailing}</View> : null}
    </>
  )

  if (onPress) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} className="flex-row items-start gap-3 px-4 py-3 active:bg-accent">
        {inner}
      </Pressable>
    )
  }

  return <View className="flex-row items-start gap-3 px-4 py-3">{inner}</View>
}