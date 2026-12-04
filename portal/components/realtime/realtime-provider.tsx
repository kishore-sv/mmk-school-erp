"use client"

import { useEffect, type ReactNode } from "react"

import { usePortalSession } from "@/components/portal-session-provider"
import { connectRealtime, disconnectRealtime } from "@/lib/realtime/socket-client"
import { bindChatSocketListeners, unbindChatSocketListeners } from "@/lib/chat/chat-socket"
import { bindNotificationSocketListeners, unbindNotificationSocketListeners } from "@/lib/realtime/notification-socket"
import { RealtimeEvents } from "@/lib/realtime/protocol"

export function PortalRealtimeProvider({ children }: { children: ReactNode }) {
  const { user, ready } = usePortalSession()

  useEffect(() => {
    if (!ready || !user) {
      disconnectRealtime()
      return
    }

    const socket = connectRealtime("portal")
    bindNotificationSocketListeners(socket)
    bindChatSocketListeners(socket)

    const refreshAnnouncements = () => {
      window.dispatchEvent(new CustomEvent("mmk:announcements-changed"))
    }
    const reconcileAnnouncements = () => {
      window.dispatchEvent(new CustomEvent("mmk:announcements-reconcile"))
    }
    socket.on(RealtimeEvents.announcementNew, refreshAnnouncements)
    socket.on(RealtimeEvents.announcementUpdated, refreshAnnouncements)
    socket.on(RealtimeEvents.announcementArchived, refreshAnnouncements)
    socket.on("connect", reconcileAnnouncements)
    socket.on(RealtimeEvents.connectionReady, reconcileAnnouncements)

    return () => {
      unbindChatSocketListeners(socket)
      unbindNotificationSocketListeners(socket)
      socket.off(RealtimeEvents.announcementNew, refreshAnnouncements)
      socket.off(RealtimeEvents.announcementUpdated, refreshAnnouncements)
      socket.off(RealtimeEvents.announcementArchived, refreshAnnouncements)
      socket.off("connect", reconcileAnnouncements)
      socket.off(RealtimeEvents.connectionReady, reconcileAnnouncements)
      disconnectRealtime()
    }
  }, [ready, user?.accountId])

  return children
}