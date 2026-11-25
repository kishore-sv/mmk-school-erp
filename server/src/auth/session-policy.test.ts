import { expect, test } from "bun:test"

import {
  accessTokenTtlSeconds,
  extendIdleDeadline,
  sessionDeadlines,
  sessionIsValid,
  sessionPolicy,
} from "./session-policy"

test("session policy defaults", () => {
  expect(accessTokenTtlSeconds()).toBeGreaterThan(0)
  const platform = sessionPolicy("platform_admin")
  const school = sessionPolicy("school_admin")
  expect(platform.absoluteTimeoutMs).toBeLessThan(school.absoluteTimeoutMs)
  expect(school.idleTimeoutMs).toBeGreaterThan(platform.idleTimeoutMs)
})

test("absolute deadline is not extended on idle refresh", () => {
  const created = sessionDeadlines("platform_admin", Date.UTC(2026, 0, 1, 0, 0, 0))
  const idleLater = extendIdleDeadline("platform_admin", Date.UTC(2026, 0, 1, 1, 0, 0))
  expect(idleLater.getTime()).toBeGreaterThan(created.idleExpiresAt.getTime())
  expect(created.absoluteExpiresAt.getTime()).toBeGreaterThan(idleLater.getTime())
})

test("session validity requires idle and absolute", () => {
  const now = Date.now()
  const idle = new Date(now + 60_000)
  const absolute = new Date(now + 120_000)
  expect(sessionIsValid({ expiresAt: idle, absoluteExpiresAt: absolute, revokedAt: null, now })).toBe(true)
  expect(
    sessionIsValid({
      expiresAt: new Date(now - 1),
      absoluteExpiresAt: absolute,
      revokedAt: null,
      now,
    }),
  ).toBe(false)
})