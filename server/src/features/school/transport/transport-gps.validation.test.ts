import { describe, expect, test } from "bun:test"

import { haversineMeters, validateGpsPayload } from "./transport-gps.validation"

describe("transport GPS validation", () => {
  test("accepts valid coordinates", () => {
    const result = validateGpsPayload({
      latitude: 12.97,
      longitude: 77.59,
      accuracyMeters: 12,
      recordedAt: new Date().toISOString(),
    })
    expect(result).not.toBeNull()
    expect(result?.latitude).toBe(12.97)
  })

  test("rejects invalid latitude", () => {
    expect(
      validateGpsPayload({
        latitude: 120,
        longitude: 77,
        recordedAt: new Date().toISOString(),
      }),
    ).toBeNull()
  })

  test("haversine distance is stable for identical points", () => {
    expect(haversineMeters(1, 1, 1, 1)).toBe(0)
  })
})