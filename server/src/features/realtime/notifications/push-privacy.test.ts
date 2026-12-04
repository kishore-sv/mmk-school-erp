import { expect, test } from "bun:test"

import { getNotificationDefinition } from "./notification-registry"
import { customNotificationCopyLooksSensitive, pushContentForNotificationType } from "./push-privacy"

test("sensitive attendance push hides student name", () => {
  const definition = getNotificationDefinition("STUDENT_MARKED_ABSENT")
  const content = pushContentForNotificationType(definition, definition.title, "Ada Lovelace was marked absent.")
  expect(content.body).not.toContain("Ada")
  expect(content.body).not.toContain("Lovelace")
  expect(content.lockScreenSafe).toBe(true)
})

test("sensitive fee push hides student name", () => {
  const definition = getNotificationDefinition("FEE_REMINDER")
  const content = pushContentForNotificationType(definition, "Fee Reminder", "A fee payment is due for Jane Doe.")
  expect(content.body).not.toContain("Jane")
  expect(content.lockScreenSafe).toBe(true)
})

test("custom notification with student name uses generic push copy", () => {
  const definition = getNotificationDefinition("CUSTOM")
  const content = pushContentForNotificationType(definition, "Update for Ravi Kumar", "Please review Ravi's record.")
  expect(content.title).toBe("New notification")
  expect(content.body).not.toContain("Ravi")
  expect(content.lockScreenSafe).toBe(true)
})

test("custom notification with fee amount uses generic push copy", () => {
  const definition = getNotificationDefinition("CUSTOM")
  const content = pushContentForNotificationType(
    definition,
    "Fee due",
    "Outstanding fee ₹12,500 for March.",
  )
  expect(content.body).not.toContain("12,500")
  expect(customNotificationCopyLooksSensitive("Fee due", "Outstanding fee ₹12,500 for March.")).toBe(true)
})

test("custom notification with examination marks uses generic push copy", () => {
  const definition = getNotificationDefinition("CUSTOM")
  const content = pushContentForNotificationType(definition, "Marks published", "Ananya scored 92/100 in Maths.")
  expect(content.body).not.toContain("92")
  expect(customNotificationCopyLooksSensitive("Marks published", "Ananya scored 92/100 in Maths.")).toBe(true)
})

test("explicitly approved non-sensitive custom notification may use detailed copy", () => {
  const definition = getNotificationDefinition("CUSTOM")
  const content = pushContentForNotificationType(definition, "System maintenance", "Portal downtime tonight.", {
    pushSurfacePolicy: "approved_non_sensitive",
  })
  expect(content.title).toBe("System maintenance")
  expect(content.body).toBe("Portal downtime tonight.")
})

test("examination push hides detailed marks copy on lock screen", () => {
  const definition = getNotificationDefinition("EXAMINATION_RESULTS_PUBLISHED_GUARDIAN")
  const content = pushContentForNotificationType(
    definition,
    definition.title,
    "Term exam results are available for Ananya Kumar. Open Exams & results to view the report card.",
  )
  expect(content.body).not.toContain("Ananya")
  expect(content.title).toBe("Examination update")
  expect(content.lockScreenSafe).toBe(true)
})

test("announcement push uses rendered title and body", () => {
  const definition = getNotificationDefinition("ANNOUNCEMENT_PUBLISHED")
  const content = pushContentForNotificationType(
    definition,
    "PTA meeting tomorrow",
    "Open to read the full announcement.",
  )
  expect(content.title).toBe("PTA meeting tomorrow")
  expect(content.body).toBe("Open to read the full announcement.")
  expect(content.body).not.toContain("Open MMK School ERP")
})

test("malicious client metadata cannot elevate push surface policy without server approval", () => {
  const definition = getNotificationDefinition("CUSTOM")
  const content = pushContentForNotificationType(definition, "Sensitive", "Fee ₹500 due", {
    pushSurfacePolicy: "generic",
  })
  expect(content.body).not.toContain("500")
  expect(content.title).toBe("New notification")
})