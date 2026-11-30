import { api } from "@/lib/api"
import type { ChatMessageDto } from "./protocol"

export type ConversationSummary = {
  id: string
  title: string | null
  updatedAt: string
}

export async function fetchConversations() {
  return api<{ items: ConversationSummary[] }>("/realtime/chat/conversations")
}

export async function fetchMessages(conversationId: string, before?: string | null) {
  const query = before ? `?before=${encodeURIComponent(before)}` : ""
  return api<{ items: ChatMessageDto[]; nextBefore: string | null }>(
    `/realtime/chat/conversations/${conversationId}/messages${query}`,
  )
}

export async function sendMessage(conversationId: string, body: string, idempotencyKey: string, clientMessageId?: string) {
  return api<{ message: ChatMessageDto; duplicate: boolean }>(`/realtime/chat/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ body, idempotencyKey, clientMessageId }),
  })
}