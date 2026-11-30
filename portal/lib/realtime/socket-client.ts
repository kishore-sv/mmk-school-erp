"use client"

import { io, type Socket } from "socket.io-client"

import { RealtimeEvents, type RealtimeClientApp } from "./protocol"

let socket: Socket | null = null

export function getRealtimeSocket(): Socket | null {
  return socket
}

export function connectRealtime(app: RealtimeClientApp): Socket {
  if (socket?.connected) {
    return socket
  }
  if (socket) {
    socket.connect()
    return socket
  }
  const origin = typeof window !== "undefined" ? window.location.origin : ""
  socket = io(origin, {
    path: "/socket.io",
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    auth: { app },
    transports: ["websocket", "polling"],
  })
  return socket
}

export function disconnectRealtime() {
  socket?.disconnect()
  socket = null
}

export { RealtimeEvents }