import type { NotificationDto } from "../../../realtime/protocol"
import type { RecipientKind } from "../recipient"
import { resolveMobileNotificationDestination } from "./notification-routes"

function readActionKey(dto: NotificationDto): string | null {
  if (typeof dto.actionKey === "string" && dto.actionKey.trim()) {
    return dto.actionKey.trim()
  }
  const fromMetadata = dto.metadata?.actionKey
  return typeof fromMetadata === "string" && fromMetadata.trim() ? fromMetadata.trim() : null
}

function readActionParams(dto: NotificationDto): Record<string, unknown> {
  const raw = dto.metadata?.actionParams
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
}

/** FCM `data` fields (string values only) for mobile deep links on notification tap. */
export function buildMobilePushNavigationData(
  dto: NotificationDto,
  recipientKind: RecipientKind,
): Record<string, string> {
  const data: Record<string, string> = {
    notificationId: dto.id,
  }
  const actionKey = readActionKey(dto)
  if (actionKey) {
    data.actionKey = actionKey
  }
  const actionParams = readActionParams(dto)
  const paramsJson = JSON.stringify(actionParams)
  if (paramsJson !== "{}") {
    data.actionParams = paramsJson
  }
  if (typeof dto.type === "string" && dto.type.trim()) {
    data.notificationType = dto.type.trim()
  }
  const mobileActionHref = resolveMobileNotificationDestination({
    actionKey,
    recipientKind,
    actionParams,
  })
  if (mobileActionHref) {
    data.mobileActionHref = mobileActionHref
  }
  return data
}