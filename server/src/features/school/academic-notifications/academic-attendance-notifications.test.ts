import { expect, test } from "bun:test"

import { formatSchoolDateDisplay } from "../../realtime/notifications/format-school-datetime"
import { dedupeTrustedRecipients } from "./recipient-resolution.service"
import {
  absentTransitionsFromPersistedWrite,
  attendanceAbsentTransitionIdempotencyKey,
  studentAbsentTransitions,
  teacherAbsentTransitions,
} from "./attendance-notifications.service"
import {
  classifyTimetableEntryChange,
  timetablePersistedEntryMeaningfullyChanged,
  type TimetableEntrySnapshot,
} from "./timetable-notifications.service"

const snapshot = (overrides: Partial<TimetableEntrySnapshot> = {}): TimetableEntrySnapshot => ({
  id: "e1",
  academicYearId: "y1",
  sectionId: "s1",
  subjectId: "sub1",
  teacherId: "t1",
  periodId: "p1",
  subjectName: "Mathematics",
  teacherName: "Mr Ravi",
  gradeName: "5",
  sectionName: "A",
  periodLabel: "Period 1",
  periodStart: "10:00",
  periodEnd: "10:45",
  ...overrides,
})

const persistedRow = {
  sectionId: "s1",
  subjectId: "sub1",
  teacherId: "t1",
  periodId: "p1",
  dayOfWeek: 1,
  effectiveFrom: "2026-01-01",
  effectiveUntil: null as string | null,
}

test("formatSchoolDateDisplay uses DD/MM/YYYY", () => {
  expect(formatSchoolDateDisplay("2026-12-02")).toBe("02/12/2026")
})

test("studentAbsentTransitions only fires on transition to absent", () => {
  const previous = new Map([
    ["en1", "present" as const],
    ["en2", "absent" as const],
    ["en3", "late" as const],
  ])
  const transitions = studentAbsentTransitions({
    previous,
    records: [
      { enrollmentId: "en1", status: "absent" },
      { enrollmentId: "en2", status: "absent" },
      { enrollmentId: "en3", status: "present" },
    ],
  })
  expect(transitions.map((row) => row.enrollmentId)).toEqual(["en1"])
})

test("studentAbsentTransitions treats not marked as eligible for first absent", () => {
  const transitions = studentAbsentTransitions({
    previous: new Map(),
    records: [{ enrollmentId: "en1", status: "absent" }],
  })
  expect(transitions).toHaveLength(1)
  expect(transitions[0]!.previousStatus).toBeNull()
})

test("studentAbsentTransitions allows late and leave to absent", () => {
  const previous = new Map([
    ["en1", "late" as const],
    ["en2", "leave" as const],
  ])
  const transitions = studentAbsentTransitions({
    previous,
    records: [
      { enrollmentId: "en1", status: "absent" },
      { enrollmentId: "en2", status: "absent" },
    ],
  })
  expect(transitions.map((row) => row.enrollmentId).sort()).toEqual(["en1", "en2"])
})

test("absentTransitionsFromPersistedWrite uses persisted status not request alone", () => {
  const transitions = absentTransitionsFromPersistedWrite({
    kind: "student",
    previous: new Map([["en1", "present"]]),
    written: [
      {
        key: "en1",
        previousStatus: "present",
        persistedStatus: "present",
        recordId: "r1",
        committedAt: new Date("2026-12-02T10:00:00.000Z"),
      },
    ],
  })
  expect(transitions).toHaveLength(0)
})

test("teacherAbsentTransitions ignores repeated absent saves", () => {
  const transitions = teacherAbsentTransitions({
    previous: new Map([["staff1", "absent"]]),
    records: [{ staffProfileId: "staff1", status: "absent" }],
  })
  expect(transitions.length).toBe(0)
})

test("teacherAbsentTransitions allows present to absent", () => {
  const transitions = teacherAbsentTransitions({
    previous: new Map([["staff1", "present"]]),
    records: [{ staffProfileId: "staff1", status: "absent" }],
  })
  expect(transitions.length).toBe(1)
})

test("attendanceAbsentTransitionIdempotencyKey distinguishes repeated present-to-absent cycles", () => {
  const keyA = attendanceAbsentTransitionIdempotencyKey({
    sessionId: "s",
    scope: "student",
    entityId: "en1",
    previousStatus: "present",
    committedAt: new Date("2026-12-02T10:00:00.000Z"),
  })
  const keyB = attendanceAbsentTransitionIdempotencyKey({
    sessionId: "s",
    scope: "student",
    entityId: "en1",
    previousStatus: "present",
    committedAt: new Date("2026-12-03T10:00:00.000Z"),
  })
  expect(keyA).not.toBe(keyB)
})

test("dedupeTrustedRecipients merges duplicate targets", () => {
  const rows = dedupeTrustedRecipients([
    { kind: "portal_parent", recipientId: "a" },
    { kind: "portal_parent", recipientId: "a" },
    { kind: "portal_student", recipientId: "b" },
  ])
  expect(rows.length).toBe(2)
})

test("classifyTimetableEntryChange detects teacher-only updates", () => {
  const before = snapshot()
  const after = snapshot({ teacherId: "t2", teacherName: "Ms Priya" })
  expect(classifyTimetableEntryChange(before, after)).toBe("teacher_changed")
})

test("classifyTimetableEntryChange returns null for no-op", () => {
  const row = snapshot()
  expect(classifyTimetableEntryChange(row, { ...row })).toBeNull()
})

test("classifyTimetableEntryChange detects subject change", () => {
  const before = snapshot()
  const after = snapshot({ subjectId: "sub2", subjectName: "Science" })
  expect(classifyTimetableEntryChange(before, after)).toBe("subject_changed")
})

test("classifyTimetableEntryChange detects rescheduled period", () => {
  const before = snapshot()
  const after = snapshot({ periodId: "p2", periodStart: "11:00", periodEnd: "11:45" })
  expect(classifyTimetableEntryChange(before, after)).toBe("rescheduled")
})

test("timetablePersistedEntryMeaningfullyChanged is false for notes-only revision bump", () => {
  const after = { ...persistedRow }
  expect(timetablePersistedEntryMeaningfullyChanged(persistedRow, after)).toBe(false)
})

test("timetablePersistedEntryMeaningfullyChanged detects teacher change", () => {
  expect(timetablePersistedEntryMeaningfullyChanged(persistedRow, { ...persistedRow, teacherId: "t2" })).toBe(true)
})