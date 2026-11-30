import { mobileApi } from "../api/client"

export type ConversationSummary = {
  id: string
  title: string | null
  updatedAt: string
}

export async function fetchConversations(schoolCode: string, accessToken: string) {
  return mobileApi<{ items: ConversationSummary[] }>("/v1/mobile/portal/realtime/chat/conversations", {
    schoolCode,
    accessToken,
  })
}

export type ChatMessage = {
  id: string
  conversationId: string
  body: string
  senderKind: string
  senderId: string
  createdAt: string
}

export async function fetchMessages(schoolCode: string, accessToken: string, conversationId: string) {
  return mobileApi<{ items: ChatMessage[]; nextBefore: string | null }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}/messages`,
    { schoolCode, accessToken },
  )
}