import { expect, test } from "bun:test"

import { normalizeTeacherLoginUsername } from "./teacher-credentials"

test("teacher login username lowercases work email", () => {
  expect(normalizeTeacherLoginUsername("Teacher.Name@School.edu")).toBe("teacher.name@school.edu")
})