import type { Socket } from "socket.io-client"

import { RealtimeEvents } from "./protocol"

export type AnnouncementRealtimeReason =
  | "announcement:inbox-changed"
  | "announcement:reconcile"

type AnnouncementListener = (reason: AnnouncementRealtimeReason) => void
const announcementListeners = new Set<AnnouncementListener>()

export function subscribeAnnouncementRealtime(listener: AnnouncementListener): () => void {
  announcementListeners.add(listener)
  return () => announcementListeners.delete(listener)
}

export function notifyAnnouncementRealtimeListeners(reason: AnnouncementRealtimeReason): void {
  for (const listener of announcementListeners) {
    listener(reason)
  }
}

type SocketAnnouncementHandlers = {
  onInboxChanged: () => void
  onConnect: () => void
}

const handlersBySocket = new WeakMap<Socket, SocketAnnouncementHandlers>()

/** Socket listeners for announcement inbox only — do not touch notification state here. */
export function attachAnnouncementRealtimeHandlers(socket: Socket): void {
  const existing = handlersBySocket.get(socket)
  if (existing) {
    socket.off(RealtimeEvents.announcementNew, existing.onInboxChanged)
    socket.off(RealtimeEvents.announcementUpdated, existing.onInboxChanged)
    socket.off(RealtimeEvents.announcementArchived, existing.onInboxChanged)
    socket.off("connect", existing.onConnect)
    socket.off(RealtimeEvents.connectionReady, existing.onConnect)
  }

  const onInboxChanged = () => {
    notifyAnnouncementRealtimeListeners("announcement:inbox-changed")
  }

  const onConnect = () => {
    notifyAnnouncementRealtimeListeners("announcement:reconcile")
  }

  const handlers: SocketAnnouncementHandlers = { onInboxChanged, onConnect }
  handlersBySocket.set(socket, handlers)

  socket.on(RealtimeEvents.announcementNew, onInboxChanged)
  socket.on(RealtimeEvents.announcementUpdated, onInboxChanged)
  socket.on(RealtimeEvents.announcementArchived, onInboxChanged)
  socket.on("connect", onConnect)
  socket.on(RealtimeEvents.connectionReady, onConnect)
}