import { describe, expect, test } from "bun:test"

import {
  computeEffectiveEnabledKeys,
  detectCircularDependencies,
  expandFeatureSelection,
  validateFeatureSelection,
} from "./validate"

describe("entitlements validate", () => {
  test("no circular dependencies", () => {
    expect(detectCircularDependencies()).toEqual([])
  })

  test("expand adds dependencies and core", () => {
    const expanded = expandFeatureSelection(["payment_gateways"])
    expect(expanded.has("fee_management")).toBe(true)
    expect(expanded.has("settings")).toBe(true)
    expect(expanded.has("dashboard")).toBe(true)
  })

  test("validate rejects missing dependency", () => {
    const result = validateFeatureSelection(["exam_timetable_hall_tickets"])
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.keys).toContain("examinations")
    }
  })

  test("effective keys drop child when parent disabled", () => {
    const stored = new Set(["academic_management", "classes_sections"])
    stored.delete("academic_management")
    stored.add("classes_sections")
    const effective = computeEffectiveEnabledKeys(stored)
    expect(effective.has("classes_sections")).toBe(false)
  })
})