import { describe, expect, test } from "bun:test"

import { durationMinutes, validateTimetableSchedule } from "./timetable-validation"

describe("timetable validation", () => {
  test("rejects end time before start time", () => {
    const result = validateTimetableSchedule(
      [
        {
          subjectId: "s1",
          subjectName: "Maths",
          examDate: "2026-03-01",
          examStartTime: "10:00",
          examEndTime: "09:00",
          roomName: null,
          scheduleInstructions: null,
        },
      ],
      { academicYearStart: "2026-04-01", academicYearEnd: "2027-03-31", requireCompleteForPublish: true },
    )
    expect(result.errors.some((e) => e.code === "INVALID_TIME_RANGE")).toBe(true)
  })

  test("warns on overlapping sessions", () => {
    const result = validateTimetableSchedule(
      [
        {
          subjectId: "s1",
          subjectName: "Maths",
          examDate: "2026-03-01",
          examStartTime: "09:00",
          examEndTime: "11:00",
          roomName: null,
          scheduleInstructions: null,
        },
        {
          subjectId: "s2",
          subjectName: "Science",
          examDate: "2026-03-01",
          examStartTime: "10:00",
          examEndTime: "12:00",
          roomName: null,
          scheduleInstructions: null,
        },
      ],
      { academicYearStart: "2026-04-01", academicYearEnd: "2027-03-31", requireCompleteForPublish: true },
    )
    expect(result.warnings.some((w) => w.code === "TIME_OVERLAP")).toBe(true)
  })

  test("duration minutes", () => {
    expect(durationMinutes("09:15", "11:00")).toBe(105)
  })
})