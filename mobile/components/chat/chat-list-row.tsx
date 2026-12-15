import { Pressable, Text, View } from "react-native"

import { formatChatListTime } from "../../lib/format-chat-time"
import type { ConversationSummary } from "../../services/chat/chat-api"
import { ChatConversationAvatar } from "./chat-conversation-avatar"

type ChatListRowProps = {
  item: ConversationSummary
  subtitle: string
  onPress: () => void
}

export function ChatListRow({ item, subtitle, onPress }: ChatListRowProps) {
  const title = item.title?.trim() || "Conversation"
  const unread = item.unreadCount > 0
  const unreadLabel = item.unreadCount > 99 ? "99+" : String(item.unreadCount)

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 bg-background px-4 py-3.5 active:bg-[#f5f6f6]"
      accessibilityRole="button"
    >
      <ChatConversationAvatar
        avatar={item.avatar}
        size={52}
        gradeName={item.gradeName}
        sectionName={item.sectionName}
      />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text
            className={`min-w-0 flex-1 text-base ${unread ? "font-bold text-foreground" : "font-semibold text-foreground"}`}
            numberOfLines={1}
          >
            {title}
          </Text>
          <Text className={`shrink-0 text-xs ${unread ? "font-semibold text-primary" : "text-[#8696a0]"}`}>
            {formatChatListTime(item.updatedAt)}
          </Text>
        </View>
        <View className="mt-0.5 flex-row items-center gap-2">
          <Text
            className={`min-w-0 flex-1 text-sm ${unread ? "font-medium text-foreground" : "text-[#667781]"}`}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
          {unread ? (
            <View className="min-h-[22px] min-w-[22px] items-center justify-center rounded-full bg-primary px-1.5">
              <Text className="text-[11px] font-bold text-primary-foreground">{unreadLabel}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}