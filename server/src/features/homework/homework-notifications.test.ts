import { expect, test } from "bun:test"

import {
  homeworkPublishedGuardianIdempotencyKey,
  homeworkPublishedStudentIdempotencyKey,
  shouldNotifyHomeworkPublished,
} from "./homework-notifications.service"

test("shouldNotifyHomeworkPublished on first publish only", () => {
  expect(shouldNotifyHomeworkPublished("draft", "published")).toBe(true)
  expect(shouldNotifyHomeworkPublished("published", "published")).toBe(false)
  expect(shouldNotifyHomeworkPublished("archived", "published")).toBe(true)
  expect(shouldNotifyHomeworkPublished("draft", "draft")).toBe(false)
})

test("homework publish idempotency keys are stable per homework", () => {
  const id = "00000000-0000-4000-8000-000000000001"
  expect(homeworkPublishedStudentIdempotencyKey(id)).toBe(`homework-published-student:${id}`)
  expect(homeworkPublishedGuardianIdempotencyKey(id)).toBe(`homework-published-guardian:${id}`)
})