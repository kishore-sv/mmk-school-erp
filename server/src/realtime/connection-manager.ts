import type { Server, Socket } from "socket.io"

import type { SocketPrincipal } from "./socket-types"

const socketsBySession = new Map<string, Set<string>>()
const principalsBySocket = new Map<string, SocketPrincipal>()

function sessionKey(principal: SocketPrincipal): string {
  return `${principal.app}:${principal.sessionId}`
}

export function registerConnection(socket: Socket, principal: SocketPrincipal): void {
  principalsBySocket.set(socket.id, principal)
  const key = sessionKey(principal)
  const set = socketsBySession.get(key) ?? new Set()
  set.add(socket.id)
  socketsBySession.set(key, set)
}

export function unregisterConnection(socketId: string): void {
  const principal = principalsBySocket.get(socketId)
  if (!principal) {
    return
  }
  principalsBySocket.delete(socketId)
  const key = sessionKey(principal)
  const set = socketsBySession.get(key)
  if (!set) {
    return
  }
  set.delete(socketId)
  if (set.size === 0) {
    socketsBySession.delete(key)
  }
}

export function disconnectSession(io: Server, principal: SocketPrincipal): void {
  const set = socketsBySession.get(sessionKey(principal))
  if (!set) {
    return
  }
  for (const socketId of set) {
    io.sockets.sockets.get(socketId)?.disconnect(true)
  }
}