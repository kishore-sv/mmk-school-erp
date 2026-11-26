import { expect, test } from "bun:test"

import { normalizeParentLoginPhone } from "./phone-normalize"

test("ten digit Indian mobile normalizes to E.164", () => {
  expect(normalizeParentLoginPhone("9876543210")).toBe("+919876543210")
})

test("12 digit with country code", () => {
  expect(normalizeParentLoginPhone("919876543210")).toBe("+919876543210")
})

test("preserves plus prefix", () => {
  expect(normalizeParentLoginPhone("+91 98765 43210")).toBe("+919876543210")
})