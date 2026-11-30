"use client"

import { useEffect, type ReactNode } from "react"

import { connectRealtime, disconnectRealtime, RealtimeEvents } from "@/lib/realtime/socket-client"

export function PortalRealtimeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const socket = connectRealtime("portal")
    const refreshAnnouncements = () => {
      window.dispatchEvent(new CustomEvent("mmk:announcements-changed"))
    }
    const refreshNotifications = () => {
      window.dispatchEvent(new CustomEvent("mmk:notifications-changed"))
    }
    socket.on(RealtimeEvents.announcementNew, refreshAnnouncements)
    socket.on(RealtimeEvents.announcementUpdated, refreshAnnouncements)
    socket.on(RealtimeEvents.announcementArchived, refreshAnnouncements)
    socket.on(RealtimeEvents.notificationNew, refreshNotifications)
    socket.on(RealtimeEvents.notificationUnreadCount, refreshNotifications)
    return () => {
      socket.off(RealtimeEvents.announcementNew, refreshAnnouncements)
      socket.off(RealtimeEvents.announcementUpdated, refreshAnnouncements)
      socket.off(RealtimeEvents.announcementArchived, refreshAnnouncements)
      socket.off(RealtimeEvents.notificationNew, refreshNotifications)
      socket.off(RealtimeEvents.notificationUnreadCount, refreshNotifications)
      disconnectRealtime()
    }
  }, [])

  return children
}