import { expect, test } from "bun:test"

import { monthKeysBetween, previousPeriodBounds } from "./analytics.helpers"

test("monthKeysBetween spans inclusive months", () => {
  expect(monthKeysBetween("2025-01-15", "2025-03-02")).toEqual(["2025-01", "2025-02", "2025-03"])
})

test("previousPeriodBounds mirrors range length", () => {
  expect(previousPeriodBounds("2025-01-10", "2025-01-16")).toEqual({
    from: "2025-01-03",
    to: "2025-01-09",
  })
})