import { describe, expect, test } from "bun:test"
import { lastModifiedForRoute } from "./route-lastmod"

describe("lastModifiedForRoute", () => {
  test("returns a valid date for the home route", () => {
    const date = lastModifiedForRoute("")
    expect(Number.isNaN(date.getTime())).toBe(false)
    expect(date.getFullYear()).toBeGreaterThanOrEqual(2025)
  })

  test("catalog routes resolve without throwing", () => {
    const date = lastModifiedForRoute("/modules/dashboard")
    expect(Number.isNaN(date.getTime())).toBe(false)
  })
})