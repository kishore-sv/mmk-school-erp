import { formatMessageDateSeparator, messageCalendarDayKey } from "../../lib/format-chat-time"
import type { ChatMessage } from "../../services/chat/chat-api"

export type ChatThreadListItem =
  | { kind: "date"; id: string; label: string }
  | { kind: "message"; id: string; message: ChatMessage }

export function buildChatThreadListItems(messages: ChatMessage[]): ChatThreadListItem[] {
  const items: ChatThreadListItem[] = []
  let lastDayKey: string | null = null

  for (const message of messages) {
    const dayKey = messageCalendarDayKey(message.createdAt)
    if (dayKey && dayKey !== lastDayKey) {
      items.push({
        kind: "date",
        id: `date-${dayKey}`,
        label: formatMessageDateSeparator(message.createdAt),
      })
      lastDayKey = dayKey
    }
    items.push({ kind: "message", id: message.id, message })
  }

  return items
}