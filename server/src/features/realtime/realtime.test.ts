import { afterAll, beforeAll, expect, test } from "bun:test"
import type { Server as HttpServer } from "node:http"
import { io as ioClient, type Socket } from "socket.io-client"

import { createApp } from "../../app"
import { initRealtime, shutdownRealtime } from "../../realtime"
import { RealtimeEvents } from "../../realtime/protocol"
import { isJoinableServerRoom, schoolUserRoom } from "../../realtime/rooms/room-manager"

let httpServer: HttpServer | undefined
let baseUrl = ""

beforeAll(async () => {
  const app = createApp()
  httpServer = app.listen(0, "127.0.0.1")
  await new Promise<void>((resolve) => httpServer!.once("listening", resolve))
  const address = httpServer.address()
  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind.")
  }
  baseUrl = `http://127.0.0.1:${address.port}`
  await initRealtime(httpServer)
})

afterAll(async () => {
  await Promise.race([shutdownRealtime(), new Promise<void>((resolve) => setTimeout(resolve, 3000))])
  await new Promise<void>((resolve) => httpServer?.close(() => resolve()))
})

test("rejects unauthenticated socket", async () => {
  const socket: Socket = ioClient(baseUrl, {
    path: "/socket.io",
    transports: ["websocket"],
    autoConnect: false,
    reconnection: false,
    auth: { app: "platform_admin" },
  })
  await new Promise<void>((resolve) => {
    socket.on("connect_error", () => resolve())
    socket.connect()
  })
  expect(socket.connected).toBe(false)
  socket.close()
})

test("room naming isolates tenants", () => {
  expect(schoolUserRoom("school-a", "user-1")).toBe("school:school-a:user:user-1")
  expect(isJoinableServerRoom("school:school-a:user:user-1")).toBe(true)
  expect(isJoinableServerRoom("evil:room")).toBe(false)
})

test("realtime protocol defines connection events", () => {
  expect(RealtimeEvents.connectionReady).toBe("connection:ready")
  expect(RealtimeEvents.chatMessageSend).toBe("chat:message:send")
})