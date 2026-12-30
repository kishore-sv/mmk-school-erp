import test, { describe } from "node:test"
import assert from "node:assert/strict"

import { buildPlatformRevenueSeries, monthKeysBetween } from "./analytics.revenue"

describe("platform revenue analytics", () => {
  test("monthKeysBetween includes start and end months", () => {
    assert.deepEqual(monthKeysBetween("2026-01-15", "2026-03-02"), ["2026-01", "2026-02", "2026-03"])
  })

  test("buildPlatformRevenueSeries sums students times monthly rate", () => {
    const commercial = [
      {
        schoolId: "school-a",
        perStudentRate: "300.00",
        billingFrequency: "monthly" as const,
        subscriptionStart: "2026-01-01",
        subscriptionEnd: "2026-12-31",
        status: "active",
      },
    ]
    const students = [
      { schoolId: "school-a", createdAt: new Date("2026-01-10T00:00:00.000Z") },
      { schoolId: "school-a", createdAt: new Date("2026-02-05T00:00:00.000Z") },
    ]

    const series = buildPlatformRevenueSeries(commercial, students, { throughDate: "2026-02-28" })

    assert.equal(series.length, 2)
    assert.equal(series[0]?.billableStudents, 1)
    assert.equal(series[0]?.monthlyRevenue, 300)
    assert.equal(series[1]?.billableStudents, 2)
    assert.equal(series[1]?.monthlyRevenue, 600)
    assert.equal(series[1]?.avgPerStudentRate, 300)
  })
})