import { expect, test } from "bun:test"

import { formatTime12h } from "./format-time-12h"

test("formatTime12h converts 24h evening times", () => {
  expect(formatTime12h("19:34")).toBe("7:34 PM")
  expect(formatTime12h("20:36")).toBe("8:36 PM")
  expect(formatTime12h("07:15")).toBe("7:15 AM")
})

test("formatTime12h leaves already formatted values", () => {
  expect(formatTime12h("7:34 PM")).toBe("7:34 PM")
})