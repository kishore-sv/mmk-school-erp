import { expect, test } from "bun:test"

import { formatInr, paiseToRupees, rupeesToPaise, sumPaise } from "./money"

test("rupeesToPaise converts decimals and strings", () => {
  expect(rupeesToPaise("10")).toBe(1000)
  expect(rupeesToPaise("10.50")).toBe(1050)
  expect(rupeesToPaise("1,234.56")).toBe(123456)
  expect(rupeesToPaise(25.5)).toBe(2550)
})

test("rupeesToPaise rejects invalid input", () => {
  expect(() => rupeesToPaise("10.555")).toThrow()
})

test("paiseToRupees formats with two decimals", () => {
  expect(paiseToRupees(1050)).toBe("10.50")
  expect(paiseToRupees(-250)).toBe("-2.50")
})

test("formatInr prefixes rupee symbol", () => {
  expect(formatInr(100)).toBe("₹1.00")
})

test("sumPaise totals values", () => {
  expect(sumPaise([100, 200, 50])).toBe(350)
})