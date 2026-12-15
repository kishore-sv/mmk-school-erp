import { expect, test } from "bun:test"

import { shouldApplyEmailStatusUpdate } from "../../../email"

test("webhook status guard blocks delivered -> sent regression", () => {
  expect(shouldApplyEmailStatusUpdate("delivered", "sent")).toBe(false)
  expect(shouldApplyEmailStatusUpdate("complained", "delivered")).toBe(false)
})