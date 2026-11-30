import type { Server as HttpServer } from "node:http"
import { Server } from "socket.io"

import { env } from "../config"
import { registerRealtimeSocketHandlers } from "../features/realtime/socket-handlers"
import { setRealtimeServer } from "../features/realtime/realtime.emit"
import { log } from "../utils/logger"
import { authenticateSocket, conversationIdsForPrincipal, hostLooksValid } from "./socket-auth"
import { RealtimeEvents } from "./protocol"
import { roomsForPrincipal } from "./rooms/room-manager"
import { createSocketRedisAdapter, closeSocketRedisClients } from "./redis-adapter"
import type { RealtimeClientApp } from "./protocol"

let ioInstance: Server | null = null

export function getIo(): Server | null {
  return ioInstance
}

export async function initRealtime(httpServer: HttpServer): Promise<Server> {
  if (ioInstance) {
    return ioInstance
  }
  const origins = env.CORS_ORIGINS.split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0)

  const io = new Server(httpServer, {
    path: env.SOCKET_IO_PATH,
    cors: {
      origin: origins.length > 0 ? origins : true,
      credentials: true,
    },
    pingTimeout: env.SOCKET_PING_TIMEOUT_MS,
    pingInterval: env.SOCKET_PING_INTERVAL_MS,
    connectionStateRecovery: { maxDisconnectionDuration: 120_000 },
  })

  try {
    const adapter = await createSocketRedisAdapter()
    io.adapter(adapter)
  } catch (error) {
    log("error", "socket.io redis adapter unavailable", {
      error: error instanceof Error ? error.message : "unknown",
    })
    if (env.NODE_ENV === "production") {
      throw error
    }
  }

  io.use(async (socket, next) => {
    const auth = (socket.handshake.auth ?? {}) as { app?: unknown; token?: unknown; schoolCode?: unknown }
    const app = auth.app as RealtimeClientApp | undefined
    if (!app || !hostLooksValid(socket.request, app)) {
      next(new Error("UNAUTHENTICATED"))
      return
    }
    const principal = await authenticateSocket(socket.request, auth)
    if (!principal) {
      next(new Error("UNAUTHENTICATED"))
      return
    }
    socket.data.principal = principal
    next()
  })

  io.on("connection", async (socket) => {
    const principal = socket.data.principal
    if (!principal) {
      socket.emit(RealtimeEvents.connectionError, {
        code: "UNAUTHENTICATED",
        message: "Sign in to continue.",
      })
      socket.disconnect(true)
      return
    }
    const conversationIds = await conversationIdsForPrincipal(principal)
    const joinRooms = roomsForPrincipal({
      app: principal.app,
      userId: principal.userId,
      schoolId: principal.schoolId,
      conversationIds,
    })
    for (const room of joinRooms) {
      await socket.join(room)
    }
    log("info", "socket connected", {
      socketId: socket.id,
      app: principal.app,
      userId: principal.userId,
      schoolId: principal.schoolId,
    })
    socket.on("disconnect", (reason) => {
      log("info", "socket disconnected", { socketId: socket.id, reason })
    })
  })

  registerRealtimeSocketHandlers(io)
  setRealtimeServer(io)
  ioInstance = io
  log("info", "socket.io ready", { path: env.SOCKET_IO_PATH })
  return io
}

export async function shutdownRealtime(): Promise<void> {
  if (ioInstance) {
    await new Promise<void>((resolve) => {
      ioInstance?.close(() => resolve())
    })
    ioInstance = null
  }
  setRealtimeServer(null)
  await closeSocketRedisClients()
}