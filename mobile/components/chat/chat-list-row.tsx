import { Pressable, Text, View } from "react-native"

import { formatChatListTime } from "../../lib/format-chat-time"
import type { ConversationSummary } from "../../services/chat/chat-api"

type ChatListRowProps = {
  item: ConversationSummary
  subtitle: string
  onPress: () => void
}

function initials(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return "?"
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase()
}

export function ChatListRow({ item, subtitle, onPress }: ChatListRowProps) {
  const title = item.title?.trim() || "Conversation"

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 bg-background px-4 py-3 active:bg-muted/40"
      accessibilityRole="button"
    >
      <View className="size-12 items-center justify-center rounded-full bg-primary/15">
        <Text className="text-base font-semibold text-primary">{initials(title)}</Text>
      </View>
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="min-w-0 flex-1 text-base font-semibold text-foreground" numberOfLines={1}>
            {title}
          </Text>
          <Text className="shrink-0 text-xs text-muted-foreground">{formatChatListTime(item.updatedAt)}</Text>
        </View>
        <Text className="mt-0.5 text-sm text-muted-foreground" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  )
}