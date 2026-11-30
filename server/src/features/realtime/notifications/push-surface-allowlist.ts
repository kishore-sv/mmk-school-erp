import type { NotificationTypeKey } from "./notification-registry"
import type { PushSurfacePolicy } from "./push-privacy"

/**
 * Notification types that may use registry-rendered detailed copy on the push surface.
 * CUSTOM is intentionally excluded — use `DETAILED_PUSH_SOURCE_MODULES` for rare operational copy.
 */
export const DETAILED_PUSH_NOTIFICATION_TYPES = new Set<NotificationTypeKey>([
  // Example: a future non-sensitive system type could be added here after privacy review.
])

/**
 * Trusted internal module keys allowed to request detailed push for CUSTOM notifications.
 * Set via `detailedPushSourceModule` on server-only create APIs (never from HTTP metadata).
 */
export const DETAILED_PUSH_SOURCE_MODULES = new Set<string>(["system:operational-maintenance"])

export type PushSurfaceAllowlistInput = {
  notificationType: NotificationTypeKey
  sourceModule?: string | null
  /** Explicit operational scope; must match `DETAILED_PUSH_SOURCE_MODULES`. */
  detailedPushSourceModule?: string | null
}

/**
 * Single gate for push surface policy at notification creation time.
 * Client metadata and direct policy flags are not consulted here.
 */
export function resolveAuthoritativePushSurfacePolicy(input: PushSurfaceAllowlistInput): PushSurfacePolicy {
  if (DETAILED_PUSH_NOTIFICATION_TYPES.has(input.notificationType)) {
    return "approved_non_sensitive"
  }

  const scope = input.detailedPushSourceModule?.trim()
  if (scope && DETAILED_PUSH_SOURCE_MODULES.has(scope)) {
    return "approved_non_sensitive"
  }

  return "generic"
}

export function isDetailedPushSourceModuleAllowed(scope: string): boolean {
  return DETAILED_PUSH_SOURCE_MODULES.has(scope.trim())
}