import { expect, test } from "bun:test"

import { notificationRegistry } from "./notification-registry"

const CLIENT_ICON_KEYS = new Set(["bell", "calendar-x", "wallet", "megaphone"])

const CLIENT_TYPE_ICON_MAP: Record<string, string> = {
  LEGACY_IN_APP: "bell",
  CUSTOM: "bell",
  STUDENT_ABSENT: "calendar-x",
  FEE_REMINDER: "wallet",
  ANNOUNCEMENT_PUBLISHED: "megaphone",
}

test("notification registry icons use supported client icon keys", () => {
  for (const definition of Object.values(notificationRegistry)) {
    expect(CLIENT_ICON_KEYS.has(definition.icon)).toBe(true)
  }
})

test("registry types match client notification-visual type map", () => {
  for (const key of Object.keys(notificationRegistry)) {
    expect(CLIENT_TYPE_ICON_MAP[key]).toBe(
      notificationRegistry[key as keyof typeof notificationRegistry].icon,
    )
  }
})