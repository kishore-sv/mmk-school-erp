"use client"

import { io, type Socket } from "socket.io-client"

import { RealtimeEvents, type RealtimeClientApp } from "./protocol"

export type ConnectionState = "idle" | "connecting" | "connected" | "disconnected" | "error"

let socket: Socket | null = null
let state: ConnectionState = "idle"
const listeners = new Set<(next: ConnectionState) => void>()

function setState(next: ConnectionState) {
  state = next
  for (const listener of listeners) {
    listener(next)
  }
}

function socketBaseUrl(): string {
  if (typeof window === "undefined") {
    return ""
  }
  return process.env.NEXT_PUBLIC_REALTIME_URL?.trim() || window.location.origin
}

export function subscribeConnectionState(listener: (next: ConnectionState) => void): () => void {
  listeners.add(listener)
  listener(state)
  return () => listeners.delete(listener)
}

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
  setState("connecting")
  socket = io(socketBaseUrl(), {
    path: "/socket.io",
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 20,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,
    auth: { app },
    transports: ["websocket", "polling"],
  })
  socket.on("connect", () => setState("connected"))
  socket.on("disconnect", () => setState("disconnected"))
  socket.on("connect_error", () => setState("error"))
  socket.on(RealtimeEvents.connectionReady, () => setState("connected"))
  return socket
}

export function disconnectRealtime(): void {
  if (!socket) {
    return
  }
  socket.removeAllListeners()
  socket.disconnect()
  socket = null
  setState("idle")
}