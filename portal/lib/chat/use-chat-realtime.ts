"use client"

export const CHAT_CHANGED_EVENT = "mmk:chat-changed"
export const CHAT_MESSAGE_NEW_EVENT = "mmk:chat-message-new"
export const CHAT_READ_UPDATE_EVENT = "mmk:chat-read-update"
export const CHAT_PARTICIPANTS_UPDATE_EVENT = "mmk:chat-participants-update"

/** Chat socket listeners are bound in {@link PortalRealtimeProvider}. */
export function useChatRealtime() {}