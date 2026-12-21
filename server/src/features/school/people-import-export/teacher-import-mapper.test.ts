import { expect, test } from "bun:test"

import { parseCsv } from "../../../lib/spreadsheet/csv"
import { TEACHER_IMPORT_HEADERS } from "./fields"
import { teacherTemplateCsv } from "./templates"
import { validateTeacherImportRow, type TeacherImportContext } from "./teacher-import-mapper"

const emptyCtx = (): TeacherImportContext => ({
  years: [{ id: "year-1", name: "2025-26", code: "2025-26", status: "active" }],
  grades: [{ id: "grade-10", name: "10", code: "10" }],
  sections: [{ id: "section-a", name: "A", code: "A", academicYearId: "year-1", gradeId: "grade-10" }],
  subjects: [{ id: "math", name: "Mathematics", code: "Mathematics" }],
  departments: [{ id: "sci", name: "Science", code: "Science", status: "active" }],
  employeeIds: new Set(),
  portalUsernames: new Set(),
  employeeIdToStaffId: new Map(),
})

const minimalTeacher = {
  first_name: "Alex",
  last_name: "Rao",
  designation: "Teacher",
  joining_date: "01/06/2024",
  work_email: "alex.rao@school.example.com",
  address_line_1: "12 Main St",
  city: "Chennai",
  state: "Tamil Nadu",
  postal_code: "600001",
}

test("teacher template row aligns with headers and leaves class teacher columns empty", () => {
  const parsed = parseCsv(teacherTemplateCsv().toString().replace(/^\uFEFF/, ""))
  expect(parsed.headers).toEqual([...TEACHER_IMPORT_HEADERS])
  const row = parsed.rows[0]!
  expect(row.create_portal_account).toBe("yes")
  expect(row.class_teacher1_academic_year).toBe("")
  expect(row.class_teacher2_grade).toBe("")
  expect(row.class_teacher3_grade).toBe("")
})

test("validateTeacherImportRow allows no class teacher assignments", () => {
  const result = validateTeacherImportRow(minimalTeacher, 2, emptyCtx(), new Map(), new Map())
  expect(result.status).toBe("valid")
  expect(result.mapped?.body.classTeacherAssignments).toBeUndefined()
})

test("validateTeacherImportRow validates class teacher only when partially filled", () => {
  const result = validateTeacherImportRow(
    { ...minimalTeacher, class_teacher2_grade: "10" },
    2,
    emptyCtx(),
    new Map(),
    new Map(),
  )
  expect(result.status).toBe("error")
  expect(result.issues.some((i) => i.message.includes("Class teacher assignment 2"))).toBe(true)
})