import { expect, test } from "bun:test"

import { getNotificationDefinition } from "./notification-registry"
import {
  DETAILED_PUSH_SOURCE_MODULES,
  isDetailedPushSourceModuleAllowed,
  resolveAuthoritativePushSurfacePolicy,
} from "./push-surface-allowlist"
import { pushContentForNotificationType } from "./push-privacy"

test("CUSTOM defaults to generic push surface", () => {
  expect(
    resolveAuthoritativePushSurfacePolicy({
      notificationType: "CUSTOM",
      detailedPushSourceModule: undefined,
    }),
  ).toBe("generic")
})

test("unauthorized detailedPushSourceModule does not approve CUSTOM push", () => {
  expect(
    resolveAuthoritativePushSurfacePolicy({
      notificationType: "CUSTOM",
      detailedPushSourceModule: "attendance:bulk-import",
    }),
  ).toBe("generic")
})

test("allowlisted source module approves detailed CUSTOM push", () => {
  const allowed = [...DETAILED_PUSH_SOURCE_MODULES][0]!
  expect(isDetailedPushSourceModuleAllowed(allowed)).toBe(true)
  expect(
    resolveAuthoritativePushSurfacePolicy({
      notificationType: "CUSTOM",
      detailedPushSourceModule: allowed,
    }),
  ).toBe("approved_non_sensitive")
})

test("unknown notification type key still resolves via registry for push dispatch", () => {
  const definition = getNotificationDefinition("CUSTOM")
  const policy = resolveAuthoritativePushSurfacePolicy({ notificationType: "CUSTOM" })
  const content = pushContentForNotificationType(definition, "Fee for Ada", "₹500 due", {
    pushSurfacePolicy: policy,
  })
  expect(content.body).not.toContain("500")
})
