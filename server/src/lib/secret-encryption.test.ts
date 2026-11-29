import { afterEach, beforeEach, expect, test } from "bun:test"

import { decryptSecret, encryptSecret, maskSecret } from "./secret-encryption"

const ORIGINAL = process.env.FEE_CREDENTIAL_ENCRYPTION_KEY

beforeEach(() => {
  process.env.NODE_ENV = "test"
  process.env.FEE_CREDENTIAL_ENCRYPTION_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
})

afterEach(() => {
  if (ORIGINAL === undefined) {
    delete process.env.FEE_CREDENTIAL_ENCRYPTION_KEY
  } else {
    process.env.FEE_CREDENTIAL_ENCRYPTION_KEY = ORIGINAL
  }
})

test("encrypt and decrypt round-trip", () => {
  const payload = encryptSecret("super-secret-merchant-key")
  expect(payload.ciphertext).toBeTruthy()
  expect(decryptSecret(payload)).toBe("super-secret-merchant-key")
})

test("maskSecret reveals last four characters", () => {
  expect(maskSecret("abcd")).toBe("••••")
  expect(maskSecret("merchant-key-1234")).toMatch(/1234$/)
})