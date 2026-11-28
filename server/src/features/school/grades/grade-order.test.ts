import { expect, test } from "bun:test"

import { compareGrades, inferDisplayOrder } from "./grade-order"

test("inferDisplayOrder reads trailing numbers from class codes", () => {
  expect(inferDisplayOrder("Class-10", "class-10")).toBe(10)
  expect(inferDisplayOrder("Class 9", "class-9")).toBe(9)
})

test("compareGrades uses natural order when display order matches", () => {
  const rows = [
    { displayOrder: 0, code: "class-10", name: "Class-10" },
    { displayOrder: 0, code: "class-1", name: "Class-1" },
    { displayOrder: 0, code: "class-2", name: "Class-2" },
    { displayOrder: 0, code: "class-9", name: "Class-9" },
  ]
  const sorted = [...rows].sort(compareGrades).map((row) => row.code)
  expect(sorted).toEqual(["class-1", "class-2", "class-9", "class-10"])
})