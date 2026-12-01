"use client"

import { useEffect, type ReactNode } from "react"

import { useAuthorization } from "@/components/authorization-provider"
import { connectRealtime, disconnectRealtime } from "@/lib/realtime/socket-client"
import { bindNotificationSocketListeners, unbindNotificationSocketListeners } from "@/lib/realtime/notification-socket"
import { RealtimeEvents } from "@/lib/realtime/protocol"

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { ready, user } = useAuthorization()

  useEffect(() => {
    if (!ready || !user) {
      disconnectRealtime()
      return
    }
    const socket = connectRealtime("school_admin")
    bindNotificationSocketListeners(socket)

    const onAnnouncements = () => {
      window.dispatchEvent(new CustomEvent("mmk:announcements-changed"))
    }
    socket.on(RealtimeEvents.announcementNew, onAnnouncements)
    socket.on(RealtimeEvents.announcementUpdated, onAnnouncements)
    socket.on(RealtimeEvents.announcementArchived, onAnnouncements)

    return () => {
      unbindNotificationSocketListeners(socket)
      socket.off(RealtimeEvents.announcementNew, onAnnouncements)
      socket.off(RealtimeEvents.announcementUpdated, onAnnouncements)
      socket.off(RealtimeEvents.announcementArchived, onAnnouncements)
      disconnectRealtime()
    }
  }, [ready, user])

  return children
}