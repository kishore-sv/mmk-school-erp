import {
  ChatConversationJoin,
  RealtimeEvents,
  type ChatMessageDto,
  type RealtimeEnvelope,
} from "../realtime/protocol"
import { getMobileRealtimeSocket } from "../realtime/socket-client"

export function joinChatConversation(conversationId: string): Promise<boolean> {
  const socket = getMobileRealtimeSocket()
  if (!socket) {
    return Promise.resolve(false)
  }
  const attemptJoin = (): Promise<boolean> =>
    new Promise((resolve) => {
      socket.emit(ChatConversationJoin, { conversationId }, (ack: { ok?: boolean } | undefined) => {
        resolve(Boolean(ack?.ok))
      })
    })
  if (!socket.connected) {
    return new Promise((resolve) => {
      const onConnect = () => {
        socket.off("connect", onConnect)
        void attemptJoin().then(resolve)
      }
      socket.on("connect", onConnect)
    })
  }
  return attemptJoin()
}

export function subscribeChatMessageNew(
  conversationId: string,
  handler: (message: ChatMessageDto) => void,
): () => void {
  const socket = getMobileRealtimeSocket()
  if (!socket) {
    return () => undefined
  }

  const listener = (envelope: RealtimeEnvelope) => {
    const payload = envelope?.payload as ChatMessageDto | undefined
    if (!payload?.id || payload.conversationId !== conversationId) {
      return
    }
    handler(payload)
  }

  socket.on(RealtimeEvents.chatMessageNew, listener)
  return () => {
    socket.off(RealtimeEvents.chatMessageNew, listener)
  }
}

export function onRealtimeSocketConnect(handler: () => void): () => void {
  const socket = getMobileRealtimeSocket()
  if (!socket) {
    return () => undefined
  }
  socket.on("connect", handler)
  return () => {
    socket.off("connect", handler)
  }
}