import { expect, test } from "bun:test"

import {
  parseArrivalTimeTo24,
  scheduleWindowFromStops,
  scheduleWindowsOverlap,
  validateStopTimesInSequence,
} from "./transport-time"

test("parses 12-hour arrival times to 24-hour storage", () => {
  expect(parseArrivalTimeTo24("7:15 AM")).toBe("07:15")
  expect(parseArrivalTimeTo24("15:30")).toBe("15:30")
})

test("detects out-of-order stop times", () => {
  const issue = validateStopTimesInSequence(
    [
      { sequence: 1, stopName: "A", arrivalTime: "07:30" },
      { sequence: 2, stopName: "B", arrivalTime: "07:15" },
    ],
    false,
  )
  expect(issue?.stopName).toBe("B")
})

test("detects overlapping schedule windows", () => {
  const a = scheduleWindowFromStops([{ arrivalTime: "07:00" }, { arrivalTime: "08:30" }])
  const b = scheduleWindowFromStops([{ arrivalTime: "07:30" }, { arrivalTime: "08:00" }])
  expect(a && b && scheduleWindowsOverlap(a, b)).toBe(true)
})