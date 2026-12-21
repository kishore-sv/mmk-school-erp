import { expect, test } from "bun:test"

import { parseImportDate } from "../../../lib/spreadsheet/dates"
import { validateStudentImportRow, type StudentImportContext } from "./student-import-mapper"

const emptyCtx = (): StudentImportContext => ({
  years: [{ id: "year-1", name: "2025-26", code: "2025-26", status: "active" }],
  grades: [{ id: "grade-1", name: "5", code: "5" }],
  sections: [{ id: "section-1", name: "A", code: "A", academicYearId: "year-1", gradeId: "grade-1" }],
  existingAdmissionNumbers: new Set(),
  existingRollKeys: new Set(),
  existingParentPhones: new Set(),
  existingStudentIdentity: [],
})

test("parseImportDate accepts DD/MM/YYYY", () => {
  expect(parseImportDate("15/08/2012")).toEqual({ iso: "2012-08-15" })
})

test("validateStudentImportRow rejects invalid photo_url", () => {
  const result = validateStudentImportRow(
    {
      first_name: "Test",
      last_name: "Student",
      photo_url: "not-a-url",
      date_of_birth: "01/01/2015",
      academic_year: "2025-26",
      grade: "5",
      section: "A",
      roll_number: "9",
      address_line_1: "Line 1",
      city: "City",
      state: "State",
      postal_code: "560001",
      parent1_full_name: "Parent",
      parent1_phone: "9876543210",
    },
    2,
    emptyCtx(),
    new Map(),
    new Map(),
  )
  expect(result.status).toBe("error")
  expect(result.issues.some((i) => i.field === "photo_url")).toBe(true)
})

test("validateStudentImportRow flags missing parent", () => {
  const result = validateStudentImportRow(
    {
      first_name: "Test",
      last_name: "Student",
      date_of_birth: "01/01/2015",
      academic_year: "2025-26",
      grade: "5",
      section: "A",
      roll_number: "9",
      address_line_1: "Line 1",
      city: "City",
      state: "State",
      postal_code: "560001",
      country: "India",
    },
    2,
    emptyCtx(),
    new Map(),
    new Map(),
  )
  expect(result.status).toBe("error")
  expect(result.issues.some((i) => i.message.includes("parent"))).toBe(true)
})