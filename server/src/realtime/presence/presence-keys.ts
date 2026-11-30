import type { RecipientKind } from "../../features/realtime/recipient"

export function presenceDeviceKey(kind: RecipientKind, recipientUserId: string, deviceId: string): string {
  return `mmk:presence:v1:${kind}:${recipientUserId}:${deviceId}`
}

/** SET of active device ids for bounded lookup (no KEYS / unbounded SCAN). */
export function presenceDeviceIndexKey(kind: RecipientKind, recipientUserId: string): string {
  return `mmk:presence:v1:index:${kind}:${recipientUserId}`
}

/** SET of socket ids connected for one device installation. */
export function presenceDeviceSocketsKey(kind: RecipientKind, recipientUserId: string, deviceId: string): string {
  return `mmk:presence:v1:sockets:${kind}:${recipientUserId}:${deviceId}`
}