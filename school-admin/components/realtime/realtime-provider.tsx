"use client"

import { useEffect, type ReactNode } from "react"

import { connectRealtime, disconnectRealtime } from "@/lib/realtime/socket-client"
import { RealtimeEvents } from "@/lib/realtime/protocol"
import { useAuthorization } from "@/components/authorization-provider"

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { ready, user } = useAuthorization()

  useEffect(() => {
    if (!ready || !user) {
      disconnectRealtime()
      return
    }
    const socket = connectRealtime("school_admin")
    const onNew = () => {
      window.dispatchEvent(new CustomEvent("mmk:notifications-changed"))
    }
    const onAnnouncements = () => {
      window.dispatchEvent(new CustomEvent("mmk:announcements-changed"))
    }
    socket.on(RealtimeEvents.notificationNew, onNew)
    socket.on(RealtimeEvents.notificationUnreadCount, onNew)
    socket.on(RealtimeEvents.announcementNew, onAnnouncements)
    socket.on(RealtimeEvents.announcementUpdated, onAnnouncements)
    socket.on(RealtimeEvents.announcementArchived, onAnnouncements)
    return () => {
      socket.off(RealtimeEvents.notificationNew, onNew)
      socket.off(RealtimeEvents.notificationUnreadCount, onNew)
      socket.off(RealtimeEvents.announcementNew, onAnnouncements)
      socket.off(RealtimeEvents.announcementUpdated, onAnnouncements)
      socket.off(RealtimeEvents.announcementArchived, onAnnouncements)
      disconnectRealtime()
    }
  }, [ready, user])

  return children
}