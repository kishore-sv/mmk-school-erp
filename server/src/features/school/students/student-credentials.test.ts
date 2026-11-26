import { expect, test } from "bun:test"

import { hashPassword, verifyPassword } from "../../platform/auth/password"
import { initialPasswordFromDob } from "./student-credentials"

test("initial password uses DDMMYYYY", () => {
  expect(initialPasswordFromDob("2012-08-15")).toBe("15082012")
})

test("initial password is hashed and verifiable without storing plaintext", async () => {
  const plain = initialPasswordFromDob("2012-08-15")
  const hash = await hashPassword(plain)
  expect(hash).not.toBe(plain)
  expect(await verifyPassword(plain, hash)).toBe(true)
})