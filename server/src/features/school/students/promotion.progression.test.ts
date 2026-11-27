import { expect, test } from "bun:test"

import { defaultPromotionDecision, isFinalGrade, suggestNextGradeId } from "./promotion.progression"

const grades = [
  { id: "a", displayOrder: 1, status: "active" as const, name: "Class 1", code: "C1", schoolId: "s", levelCategory: "primary" as const, description: null, createdAt: new Date(), updatedAt: new Date() },
  { id: "b", displayOrder: 2, status: "active" as const, name: "Class 2", code: "C2", schoolId: "s", levelCategory: "primary" as const, description: null, createdAt: new Date(), updatedAt: new Date() },
  { id: "c", displayOrder: 3, status: "active" as const, name: "Class 3", code: "C3", schoolId: "s", levelCategory: "primary" as const, description: null, createdAt: new Date(), updatedAt: new Date() },
]

test("suggestNextGradeId returns the next active grade by display order", () => {
  expect(suggestNextGradeId("a", grades)).toBe("b")
  expect(suggestNextGradeId("b", grades)).toBe("c")
  expect(suggestNextGradeId("c", grades)).toBeNull()
})

test("default decision promotes when a next grade exists", () => {
  expect(defaultPromotionDecision("a", grades)).toBe("promoted")
  expect(defaultPromotionDecision("c", grades)).toBe("completed")
})

test("isFinalGrade identifies the last configured grade", () => {
  expect(isFinalGrade("c", grades)).toBe(true)
  expect(isFinalGrade("a", grades)).toBe(false)
})