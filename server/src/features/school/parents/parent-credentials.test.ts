import { expect, test } from "bun:test"

import { parentLoginUsernameFromPhone } from "./parent-credentials"

test("parent login uses normalized phone", () => {
  expect(parentLoginUsernameFromPhone("9876543210")).toBe("+919876543210")
})