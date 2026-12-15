import { expect, test } from "bun:test"

import { normalizeResendError } from "./errors"

test("normalizeResendError marks rate limits retryable", () => {
  const normalized = normalizeResendError({ message: "Too many requests", statusCode: 429 })
  expect(normalized.retryable).toBe(true)
  expect(normalized.code).toBe("PROVIDER_TRANSIENT")
})

test("normalizeResendError marks validation errors permanent", () => {
  const normalized = normalizeResendError({ message: "Invalid from", statusCode: 422 })
  expect(normalized.retryable).toBe(false)
})