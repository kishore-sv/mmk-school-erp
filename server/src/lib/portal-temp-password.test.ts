import { expect, test } from "bun:test"

import { verifyPassword } from "../features/platform/auth/password"
import { generateTemporaryPassword, hashTemporaryPassword } from "./portal-temp-password"

test("generateTemporaryPassword uses expected alphabet length", () => {
  const pwd = generateTemporaryPassword(14)
  expect(pwd).toHaveLength(14)
  expect(pwd).toMatch(/^[A-Za-z0-9]+$/)
})

test("hashTemporaryPassword hashes and verifies", async () => {
  const plain = generateTemporaryPassword()
  const hash = await hashTemporaryPassword(plain)
  expect(hash).not.toBe(plain)
  expect(await verifyPassword(plain, hash)).toBe(true)
})