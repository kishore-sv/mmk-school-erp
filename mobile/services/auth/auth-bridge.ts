import type { MobileSession, PortalUser } from "../../types/portal"

export type StoredCredentials = {
  schoolCode: string
  accessToken: string
  refreshToken: string
}

export type MobileAuthBridge = {
  getCredentials: () => StoredCredentials | null
  onSessionRefreshed: (payload: { user: PortalUser; session: MobileSession }) => Promise<void>
  onSessionExpired: () => Promise<void>
}

let bridge: MobileAuthBridge | null = null

export function registerMobileAuthBridge(next: MobileAuthBridge | null): void {
  bridge = next
}

export function getMobileAuthBridge(): MobileAuthBridge | null {
  return bridge
}