"use client"

import { useEffect, type ReactNode } from "react"

import { connectRealtime, disconnectRealtime } from "@/lib/realtime/socket-client"
import { bindNotificationSocketListeners, unbindNotificationSocketListeners } from "@/lib/realtime/notification-socket"

export function PlatformRealtimeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const socket = connectRealtime("platform_admin")
    bindNotificationSocketListeners(socket)
    return () => {
      unbindNotificationSocketListeners(socket)
      disconnectRealtime()
    }
  }, [])

  return children
}