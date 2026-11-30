import type { RealtimeClientApp } from "./protocol"
import type { PortalRole } from "../features/school/portal-auth/token"

export type SocketPrincipal = {
  app: RealtimeClientApp
  userId: string
  sessionId: string
  schoolId: string | null
  tenantId: string | null
  portalRole?: PortalRole
  portalEntityId?: string
  deviceId: string
}

export type AuthenticatedSocketData = {
  principal: SocketPrincipal
  joinedRooms: Set<string>
}