import { expect, test } from "bun:test"

import { studentTransportAssignSchema, studentTransportListQuerySchema } from "./student-transport-assignments.schemas"

test("student transport list query requires academic year and grade", () => {
  const parsed = studentTransportListQuerySchema.parse({
    academicYearId: "11111111-1111-4111-8111-111111111111",
    gradeId: "22222222-2222-4222-8222-222222222222",
    page: 1,
  })
  expect(parsed.assignmentStatus).toBe("all")
  expect(parsed.pageSize).toBe(25)
})

test("student transport assign schema validates replace mode", () => {
  const parsed = studentTransportAssignSchema.parse({
    academicYearId: "11111111-1111-4111-8111-111111111111",
    gradeId: "22222222-2222-4222-8222-222222222222",
    studentEnrollmentIds: ["33333333-3333-4333-8333-333333333333"],
    routeId: "44444444-4444-4444-8444-444444444444",
    replaceMode: "replace_existing",
    confirmReplace: true,
  })
  expect(parsed.replaceMode).toBe("replace_existing")
})