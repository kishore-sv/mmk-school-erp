import { expect, test } from "bun:test"

import { resendEventToStatus, shouldApplyEmailStatusUpdate } from "./webhook-status"

test("maps resend delivery events to job statuses", () => {
  expect(resendEventToStatus("email.sent")).toBe("sent")
  expect(resendEventToStatus("email.delivered")).toBe("delivered")
  expect(resendEventToStatus("email.bounced")).toBe("bounced")
  expect(resendEventToStatus("email.complained")).toBe("complained")
  expect(resendEventToStatus("email.delivery_delayed")).toBeNull()
})

test("prevents regressing from delivered to sent", () => {
  expect(shouldApplyEmailStatusUpdate("delivered", "sent")).toBe(false)
  expect(shouldApplyEmailStatusUpdate("sent", "delivered")).toBe(true)
  expect(shouldApplyEmailStatusUpdate("bounced", "sent")).toBe(false)
})