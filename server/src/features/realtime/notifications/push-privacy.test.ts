import { expect, test } from "bun:test"

import { getNotificationDefinition } from "./notification-registry"
import { pushContentForNotificationType } from "./push-privacy"

test("sensitive attendance push hides student name", () => {
  const definition = getNotificationDefinition("STUDENT_ABSENT")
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

test("generic custom notification may keep caller-provided text", () => {
  const definition = getNotificationDefinition("CUSTOM")
  const content = pushContentForNotificationType(definition, "Hello", "World")
  expect(content.title).toBe("Hello")
  expect(content.body).toBe("World")
})