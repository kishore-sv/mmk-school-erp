import { expect, test } from "bun:test"

import { shouldSkipPresentDevicesForPush } from "./process-push-outbox"

test("push presence skip disabled on ack timeout fallback", () => {
  expect(
    shouldSkipPresentDevicesForPush({
      status: "sent",
      errorCode: "ACK_TIMEOUT",
    } as never),
  ).toBe(false)
})

test("push presence skip enabled when in-app sent without needing fallback", () => {
  expect(
    shouldSkipPresentDevicesForPush({
      status: "sent",
      errorCode: null,
    } as never),
  ).toBe(true)
})

test("push waits while in-app still processing", () => {
  expect(
    shouldSkipPresentDevicesForPush({
      status: "processing",
      errorCode: null,
    } as never),
  ).toBe(true)
})