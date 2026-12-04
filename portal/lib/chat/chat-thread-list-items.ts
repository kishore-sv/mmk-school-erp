import type { ChatMessageDto } from "@/lib/realtime/protocol"

import { formatChatMessageDateSeparator, messageCalendarDayKey } from "./chat-message-date"

export type ChatThreadListItem =
  | { kind: "date"; id: string; label: string }
  | { kind: "message"; id: string; message: ChatMessageDto }

export function buildChatThreadListItems(messages: ChatMessageDto[]): ChatThreadListItem[] {
  const items: ChatThreadListItem[] = []
  let lastDayKey: string | null = null

  for (const message of messages) {
    const dayKey = messageCalendarDayKey(message.createdAt)
    if (dayKey && dayKey !== lastDayKey) {
      items.push({
        kind: "date",
        id: `date-${dayKey}`,
        label: formatChatMessageDateSeparator(message.createdAt),
      })
      lastDayKey = dayKey
    }
    items.push({ kind: "message", id: message.id, message })
  }

  return items
}