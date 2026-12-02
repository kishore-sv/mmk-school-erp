import { describe, expect, test } from "bun:test"

import { notificationBadgeLabel } from "../lib/notification-badge"

describe("notification vs announcement UI independence", () => {
  test("notification badge helper is unrelated to announcement dot", () => {
    expect(notificationBadgeLabel(0)).toBeNull()
    expect(notificationBadgeLabel(3)).toBe("3")
    expect(notificationBadgeLabel(100)).toBe("99+")
  })
})