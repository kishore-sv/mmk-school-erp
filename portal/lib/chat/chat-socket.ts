import type { Socket } from "socket.io-client"

import {
  CHAT_CHANGED_EVENT,
  CHAT_MESSAGE_NEW_EVENT,
  CHAT_READ_UPDATE_EVENT,
} from "@/lib/chat/use-chat-realtime"
import { RealtimeEvents, type ChatMessageDto, type ChatReadUpdatePayload, type RealtimeEnvelope } from "@/lib/realtime/protocol"

type ChatSocketHandlers = {
  onMessageNew: (raw: RealtimeEnvelope | ChatMessageDto) => void
  onReadUpdate: (raw: RealtimeEnvelope | ChatReadUpdatePayload) => void
}

const handlersBySocket = new WeakMap<Socket, ChatSocketHandlers>()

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

/** Register chat listeners once per socket; survives reconnect on the same instance. */
export function bindChatSocketListeners(socket: Socket): void {
  if (handlersBySocket.has(socket)) {
    return
  }

  const onMessageNew = (raw: RealtimeEnvelope | ChatMessageDto) => {
    const message = unwrapChatMessage(raw)
    if (!message || typeof window === "undefined") {
      return
    }
    window.dispatchEvent(new CustomEvent(CHAT_MESSAGE_NEW_EVENT, { detail: message }))
    window.dispatchEvent(new CustomEvent(CHAT_CHANGED_EVENT))
  }

  const onReadUpdate = (raw: RealtimeEnvelope | ChatReadUpdatePayload) => {
    const update = unwrapChatReadUpdate(raw)
    if (!update || typeof window === "undefined") {
      return
    }
    window.dispatchEvent(new CustomEvent(CHAT_READ_UPDATE_EVENT, { detail: update }))
  }

  handlersBySocket.set(socket, { onMessageNew, onReadUpdate })
  socket.on(RealtimeEvents.chatMessageNew, onMessageNew)
  socket.on(RealtimeEvents.chatReadUpdate, onReadUpdate)
}

export function unbindChatSocketListeners(socket: Socket): void {
  const handlers = handlersBySocket.get(socket)
  if (!handlers) {
    return
  }
  socket.off(RealtimeEvents.chatMessageNew, handlers.onMessageNew)
  socket.off(RealtimeEvents.chatReadUpdate, handlers.onReadUpdate)
  handlersBySocket.delete(socket)
}