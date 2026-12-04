import type { Socket } from "socket.io-client"

import {
  ChatConversationJoin,
  RealtimeEvents,
  type ChatMessageDto,
  type ChatReadUpdatePayload,
  type RealtimeEnvelope,
} from "../realtime/protocol"
import { getMobileRealtimeSocket } from "../realtime/socket-client"

type ChatMessageListener = (message: ChatMessageDto) => void
type ChatReadListener = (update: ChatReadUpdatePayload) => void
type ChatListListener = () => void

const messageListeners = new Set<ChatMessageListener>()
const readListeners = new Set<ChatReadListener>()
const listListeners = new Set<ChatListListener>()

type SocketChatHandlers = {
  onMessageNew: (raw: RealtimeEnvelope | ChatMessageDto) => void
  onReadUpdate: (raw: RealtimeEnvelope | ChatReadUpdatePayload) => void
}

const handlersBySocket = new WeakMap<Socket, SocketChatHandlers>()

function unwrapChatMessage(raw: RealtimeEnvelope | ChatMessageDto): ChatMessageDto | null {
  if (raw && typeof raw === "object" && "payload" in raw && raw.payload) {
    const payload = raw.payload as ChatMessageDto
    return payload?.id ? payload : null
  }
  const message = raw as ChatMessageDto
  return message?.id ? message : null
}

function unwrapChatReadUpdate(raw: RealtimeEnvelope | ChatReadUpdatePayload): ChatReadUpdatePayload | null {
  if (raw && typeof raw === "object" && "payload" in raw && raw.payload) {
    const payload = raw.payload as ChatReadUpdatePayload
    return payload?.conversationId ? payload : null
  }
  const update = raw as ChatReadUpdatePayload
  return update?.conversationId ? update : null
}

function notifyMessage(message: ChatMessageDto): void {
  for (const listener of messageListeners) {
    listener(message)
  }
  for (const listener of listListeners) {
    listener()
  }
}

function notifyRead(update: ChatReadUpdatePayload): void {
  for (const listener of readListeners) {
    listener(update)
  }
}

export function subscribeChatListInvalidated(listener: ChatListListener): () => void {
  listListeners.add(listener)
  return () => listListeners.delete(listener)
}

export function subscribeChatMessageAny(listener: ChatMessageListener): () => void {
  messageListeners.add(listener)
  return () => messageListeners.delete(listener)
}

export function subscribeChatReadAny(listener: ChatReadListener): () => void {
  readListeners.add(listener)
  return () => readListeners.delete(listener)
}

/** Register Socket.IO chat listeners (idempotent per socket). */
export function attachMobileChatRealtimeHandlers(socket: Socket): void {
  const existing = handlersBySocket.get(socket)
  if (existing) {
    socket.off(RealtimeEvents.chatMessageNew, existing.onMessageNew)
    socket.off(RealtimeEvents.chatReadUpdate, existing.onReadUpdate)
  }

  const onMessageNew = (raw: RealtimeEnvelope | ChatMessageDto) => {
    const message = unwrapChatMessage(raw)
    if (!message) {
      return
    }
    notifyMessage(message)
  }

  const onReadUpdate = (raw: RealtimeEnvelope | ChatReadUpdatePayload) => {
    const update = unwrapChatReadUpdate(raw)
    if (!update) {
      return
    }
    notifyRead(update)
  }

  socket.on(RealtimeEvents.chatMessageNew, onMessageNew)
  socket.on(RealtimeEvents.chatReadUpdate, onReadUpdate)
  handlersBySocket.set(socket, { onMessageNew, onReadUpdate })
}

export function joinChatConversation(conversationId: string): Promise<boolean> {
  const socket = getMobileRealtimeSocket()
  if (!socket) {
    return Promise.resolve(false)
  }
  attachMobileChatRealtimeHandlers(socket)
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
  return subscribeChatMessageAny((message) => {
    if (message.conversationId !== conversationId) {
      return
    }
    handler(message)
  })
}

export function subscribeChatReadUpdate(
  conversationId: string,
  handler: (update: ChatReadUpdatePayload) => void,
): () => void {
  return subscribeChatReadAny((update) => {
    if (update.conversationId !== conversationId) {
      return
    }
    handler(update)
  })
}

export function onRealtimeSocketConnect(handler: () => void): () => void {
  const socket = getMobileRealtimeSocket()
  if (!socket) {
    return () => undefined
  }
  socket.on("connect", handler)
  socket.on(RealtimeEvents.connectionReady, handler)
  return () => {
    socket.off("connect", handler)
    socket.off(RealtimeEvents.connectionReady, handler)
  }
}