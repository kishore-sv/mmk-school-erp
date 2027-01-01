import { describe, expect, test } from "bun:test"

import { haversineMeters } from "./transport-gps.validation"

describe("stop geofence math", () => {
  test("detects proximity within radius", () => {
    const d = haversineMeters(12.9716, 77.5946, 12.97165, 77.59465)
    expect(d).toBeLessThan(100)
  })
})