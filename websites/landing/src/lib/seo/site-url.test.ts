import { describe, expect, test } from "bun:test"
import { absoluteUrl, CANONICAL_HOST, CANONICAL_PRODUCTION_URL, LEGACY_MARKETING_HOSTS, resolveSiteUrl } from "./site-url"

describe("resolveSiteUrl", () => {
  test("uses canonical production URL in production when env is unset", () => {
    const original = process.env.NODE_ENV
    const prevPublic = process.env.NEXT_PUBLIC_SITE_URL
    delete process.env.NEXT_PUBLIC_SITE_URL
    process.env.NODE_ENV = "production"
    expect(resolveSiteUrl()).toBe(CANONICAL_PRODUCTION_URL)
    process.env.NODE_ENV = original
    if (prevPublic !== undefined) process.env.NEXT_PUBLIC_SITE_URL = prevPublic
  })

  test("absoluteUrl builds www canonical paths", () => {
    expect(absoluteUrl("/pricing", CANONICAL_PRODUCTION_URL)).toBe("https://www.mmkerp.com/pricing")
    expect(absoluteUrl("/", CANONICAL_PRODUCTION_URL)).toBe("https://www.mmkerp.com/")
  })
})

describe("legacy hosts", () => {
  test("includes old marketing domain variants", () => {
    expect(LEGACY_MARKETING_HOSTS).toContain("mmkerp.tech")
    expect(LEGACY_MARKETING_HOSTS).toContain("www.mmkerp.tech")
  })

  test("canonical host is www", () => {
    expect(CANONICAL_HOST).toBe("www.mmkerp.com")
  })
})