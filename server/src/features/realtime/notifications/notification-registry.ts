import { ApiError } from "../../platform/errors"
import {
  assertTemplateVariables,
  renderNotificationTemplate,
} from "./notification-templates"
import type { NotificationTypeDefinition } from "./notification-types"
import { resolveNotificationActionKey } from "./notification-routes"

export const notificationRegistry = {
  LEGACY_IN_APP: {
    type: "LEGACY_IN_APP",
    category: "system",
    priority: "normal",
    icon: "bell",
    title: "{title}",
    message: "{body}",
    destination: null,
    channels: { inApp: true, push: false },
    actionable: false,
    variables: ["title", "body"],
  },
  CUSTOM: {
    type: "CUSTOM",
    category: "system",
    priority: "normal",
    icon: "bell",
    title: "{title}",
    message: "{body}",
    destination: null,
    channels: { inApp: true, push: true },
    actionable: false,
    variables: ["title", "body"],
  },
  STUDENT_MARKED_ABSENT: {
    type: "STUDENT_MARKED_ABSENT",
    category: "attendance",
    priority: "high",
    icon: "calendar-x",
    title: "Student Marked Absent",
    message: "{description}",
    destination: { type: "route", routeKey: "attendance.student" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["description", "attendanceDate", "studentId"],
  },
  TEACHER_MARKED_ABSENT: {
    type: "TEACHER_MARKED_ABSENT",
    category: "attendance",
    priority: "high",
    icon: "user-check",
    title: "Attendance Marked Absent",
    message: "Your attendance was marked absent for {attendanceDate}.",
    destination: { type: "route", routeKey: "attendance.teacher" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["attendanceDate"],
  },
  TIMETABLE_PERIOD_CANCELLED: {
    type: "TIMETABLE_PERIOD_CANCELLED",
    category: "academics",
    priority: "high",
    icon: "calendar",
    title: "Timetable Update",
    message: "{description}",
    destination: { type: "route", routeKey: "timetable.view" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["description", "academicYearId", "occurrenceDate", "date"],
  },
  TIMETABLE_PERIOD_RESCHEDULED: {
    type: "TIMETABLE_PERIOD_RESCHEDULED",
    category: "academics",
    priority: "high",
    icon: "calendar",
    title: "Class Schedule Changed",
    message: "{description}",
    destination: { type: "route", routeKey: "timetable.view" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["description", "academicYearId", "occurrenceDate", "date"],
  },
  TIMETABLE_TEACHER_CHANGED: {
    type: "TIMETABLE_TEACHER_CHANGED",
    category: "academics",
    priority: "high",
    icon: "calendar",
    title: "Teacher Changed",
    message: "{description}",
    destination: { type: "route", routeKey: "timetable.view" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["description", "academicYearId", "occurrenceDate", "date"],
  },
  TIMETABLE_SUBJECT_CHANGED: {
    type: "TIMETABLE_SUBJECT_CHANGED",
    category: "academics",
    priority: "high",
    icon: "calendar",
    title: "Subject Updated",
    message: "{description}",
    destination: { type: "route", routeKey: "timetable.view" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["description", "academicYearId", "occurrenceDate", "date"],
  },
  TIMETABLE_PERIOD_UPDATED: {
    type: "TIMETABLE_PERIOD_UPDATED",
    category: "academics",
    priority: "normal",
    icon: "calendar",
    title: "Timetable Update",
    message: "{description}",
    destination: { type: "route", routeKey: "timetable.view" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["description", "academicYearId", "occurrenceDate", "date"],
  },
  FEE_REMINDER: {
    type: "FEE_REMINDER",
    category: "fees",
    priority: "high",
    icon: "wallet",
    title: "Fee Reminder",
    message: "A fee payment is due for {studentName}.",
    destination: { type: "route", routeKey: "fees.student-payment" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["studentName", "studentId"],
  },
  ANNOUNCEMENT_PUBLISHED: {
    type: "ANNOUNCEMENT_PUBLISHED",
    category: "announcements",
    priority: "normal",
    icon: "megaphone",
    title: "{announcementTitle}",
    message: "Open to read the full announcement.",
    destination: { type: "route", routeKey: "announcements.detail" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["announcementTitle", "announcementId"],
  },
  CHAT_MESSAGE_RECEIVED: {
    type: "CHAT_MESSAGE_RECEIVED",
    category: "communication",
    priority: "normal",
    icon: "message",
    title: "New message",
    message: "You have a new message",
    destination: { type: "route", routeKey: "chat.conversation" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["contextTitle"],
  },
  EXAMINATION_MARKS_ENTRY_OPENED: {
    type: "EXAMINATION_MARKS_ENTRY_OPENED",
    category: "examination",
    priority: "high",
    icon: "school-exam",
    title: "Marks entry open",
    message:
      "{examinationName} · {classLabel}. Enter marks for your {assignmentCount} assigned subject(s) before the entry window closes.",
    destination: { type: "route", routeKey: "examination.teacher.marks" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["examinationName", "classLabel", "assignmentCount", "examinationId"],
  },
  EXAMINATION_MARKS_SUBMITTED: {
    type: "EXAMINATION_MARKS_SUBMITTED",
    category: "examination",
    priority: "normal",
    icon: "school-exam",
    title: "Marks submitted for review",
    message: "{teacherName} submitted {subjectName} marks for {examinationName} · {classLabel}.",
    destination: { type: "route", routeKey: "examination.admin.marks_review" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["teacherName", "subjectName", "examinationName", "classLabel", "examinationId", "submissionId"],
  },
  EXAMINATION_RESULTS_PUBLISHED_STUDENT: {
    type: "EXAMINATION_RESULTS_PUBLISHED_STUDENT",
    category: "examination",
    priority: "high",
    icon: "school-exam",
    title: "Exam results published",
    message: "{examinationName} · {classLabel} results are available. Open Exams & results to view your report card.",
    destination: { type: "route", routeKey: "examination.portal.results" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["examinationName", "classLabel", "examinationId"],
  },
  EXAMINATION_RESULTS_PUBLISHED_GUARDIAN: {
    type: "EXAMINATION_RESULTS_PUBLISHED_GUARDIAN",
    category: "examination",
    priority: "high",
    icon: "school-exam",
    title: "Exam results published",
    message:
      "{examinationName} results are available for {studentName}. Open Exams & results to view the report card.",
    destination: { type: "route", routeKey: "examination.portal.results" },
    channels: { inApp: true, push: true },
    actionable: true,
    variables: ["examinationName", "classLabel", "studentName", "examinationId", "studentId"],
  },
} as const satisfies Record<string, NotificationTypeDefinition>

export type NotificationTypeKey = keyof typeof notificationRegistry

export function getNotificationDefinition(type: string): NotificationTypeDefinition {
  const definition = notificationRegistry[type as NotificationTypeKey]
  if (!definition) {
    throw new ApiError(400, "VALIDATION_ERROR", `Unknown notification type: ${type}`)
  }
  return definition
}

export function renderNotificationContent(
  type: NotificationTypeKey,
  variables: Record<string, string>,
): {
  definition: NotificationTypeDefinition
  title: string
  body: string
  actionKey: string | null
} {
  const definition = getNotificationDefinition(type)
  assertTemplateVariables(definition.variables, variables)
  const title = renderNotificationTemplate(definition.title, variables)
  const body = renderNotificationTemplate(definition.message, variables)
  const actionKey = definition.destination?.routeKey ?? null
  if (actionKey) {
    const route = resolveNotificationActionKey(actionKey)
    if (!route) {
      throw new ApiError(400, "VALIDATION_ERROR", `Unknown notification route key: ${actionKey}`)
    }
  }
  return { definition, title, body, actionKey }
}