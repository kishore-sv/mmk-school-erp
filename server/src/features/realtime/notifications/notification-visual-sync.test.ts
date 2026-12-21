import { expect, test } from "bun:test"

import { notificationRegistry } from "./notification-registry"

const CLIENT_ICON_KEYS = new Set([
  "bell",
  "calendar",
  "calendar-x",
  "user-check",
  "wallet",
  "megaphone",
  "message",
  "school-exam",
])

const CLIENT_TYPE_ICON_MAP: Record<string, string> = {
  LEGACY_IN_APP: "bell",
  CUSTOM: "bell",
  STUDENT_MARKED_ABSENT: "calendar-x",
  TEACHER_MARKED_ABSENT: "user-check",
  TIMETABLE_PERIOD_CANCELLED: "calendar",
  TIMETABLE_PERIOD_RESCHEDULED: "calendar",
  TIMETABLE_TEACHER_CHANGED: "calendar",
  TIMETABLE_SUBJECT_CHANGED: "calendar",
  TIMETABLE_PERIOD_UPDATED: "calendar",
  FEE_REMINDER: "wallet",
  ANNOUNCEMENT_PUBLISHED: "megaphone",
  CHAT_MESSAGE_RECEIVED: "message",
  EXAMINATION_MARKS_ENTRY_OPENED: "school-exam",
  EXAMINATION_MARKS_SUBMITTED: "school-exam",
  EXAMINATION_RESULTS_PUBLISHED_STUDENT: "school-exam",
  EXAMINATION_RESULTS_PUBLISHED_GUARDIAN: "school-exam",
  EXAMINATION_TIMETABLE_PUBLISHED_STUDENT: "school-exam",
  EXAMINATION_TIMETABLE_PUBLISHED_GUARDIAN: "school-exam",
  EXAMINATION_HALL_TICKETS_PUBLISHED_STUDENT: "school-exam",
  EXAMINATION_HALL_TICKETS_PUBLISHED_GUARDIAN: "school-exam",
  HOMEWORK_PUBLISHED_STUDENT: "calendar",
  HOMEWORK_PUBLISHED_GUARDIAN: "calendar",
  ADMISSION_APPLICATION_SUBMITTED: "bell",
  ADMISSION_CORRECTION_SUBMITTED: "bell",
  ADMISSION_PARENT_ENQUIRY_NEW: "message",
  ADMISSION_PARENT_ENQUIRY_REPLY: "message",
  ADMISSION_PUBLIC_ENQUIRY_RECEIVED: "bell",
  ADMISSION_PAYMENT_ATTENTION: "wallet",
  ADMISSION_APPLICATION_REOPENED: "bell",
  ADMISSION_CORRECTION_DEADLINE_MISSED: "bell",
  ADMISSION_APPLICATION_ACCEPTED: "bell",
  ADMISSION_ENROLLMENT_ATTENTION: "bell",
}

test("notification registry icons use supported client icon keys", () => {
  for (const definition of Object.values(notificationRegistry)) {
    expect(CLIENT_ICON_KEYS.has(definition.icon)).toBe(true)
  }
})

test("registry types match client notification-visual type map", () => {
  for (const key of Object.keys(notificationRegistry)) {
    expect(CLIENT_TYPE_ICON_MAP[key]).toBe(
      notificationRegistry[key as keyof typeof notificationRegistry].icon,
    )
  }
})