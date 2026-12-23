import { expect, test } from "bun:test"

import { normalizeSupportPhone } from "./support-phone"

test("normalizes ten digit Indian mobile", () => {
  expect(normalizeSupportPhone("9840012345")).toBe("+919840012345")
})

test("preserves international prefix", () => {
  expect(normalizeSupportPhone("+1 415 555 0100")).toBe("+14155550100")
})