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
    socket.on(RealtimeEvents.notificationNew, onNew)
    socket.on(RealtimeEvents.notificationUnreadCount, onNew)
    return () => {
      socket.off(RealtimeEvents.notificationNew, onNew)
      socket.off(RealtimeEvents.notificationUnreadCount, onNew)
      disconnectRealtime()
    }
  }, [ready, user])

  return children
}