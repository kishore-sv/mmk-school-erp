"use client"

import { useEffect } from "react"

import { connectRealtime, getRealtimeSocket } from "@/lib/realtime/socket-client"
import type { ChatMessageDto, RealtimeEnvelope } from "@/lib/realtime/protocol"
import { RealtimeEvents } from "@/lib/realtime/protocol"

export const CHAT_CHANGED_EVENT = "mmk:chat-changed"
export const CHAT_MESSAGE_NEW_EVENT = "mmk:chat-message-new"

function unwrapChatMessage(raw: RealtimeEnvelope<typeof RealtimeEvents.chatMessageNew, ChatMessageDto> | ChatMessageDto): ChatMessageDto {
  if (raw && typeof raw === "object" && "payload" in raw && raw.payload) {
    return raw.payload
  }
  return raw as ChatMessageDto
}

export function useChatRealtime() {
  useEffect(() => {
    const socket = getRealtimeSocket() ?? connectRealtime("portal")

    const onMessageNew = (raw: RealtimeEnvelope<typeof RealtimeEvents.chatMessageNew, ChatMessageDto> | ChatMessageDto) => {
      const message = unwrapChatMessage(raw)
      window.dispatchEvent(new CustomEvent(CHAT_MESSAGE_NEW_EVENT, { detail: message }))
      window.dispatchEvent(new CustomEvent(CHAT_CHANGED_EVENT))
    }

    socket.on(RealtimeEvents.chatMessageNew, onMessageNew)
    return () => {
      socket.off(RealtimeEvents.chatMessageNew, onMessageNew)
    }
  }, [])
}