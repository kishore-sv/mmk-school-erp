import { expect, test } from "bun:test"

import { pushQueueScore, PUSH_QUEUE_LEGACY_SCORE_MAX } from "./push-priority"

test("push queue score orders by priority then FIFO", () => {
  const t = 1_700_000_000_000
  const critical = pushQueueScore("critical", t)
  const high = pushQueueScore("high", t)
  const low = pushQueueScore("low", t)
  expect(critical).toBeLessThan(high)
  expect(high).toBeLessThan(low)
  expect(pushQueueScore("high", t + 1)).toBeGreaterThan(pushQueueScore("high", t))
})

test("delayed retries score after immediately eligible same priority", () => {
  const now = Date.now()
  const immediate = pushQueueScore("normal", now)
  const delayed = pushQueueScore("normal", now + 60_000)
  expect(immediate).toBeLessThan(delayed)
})

test("higher priority beats delayed lower priority job", () => {
  const now = Date.now()
  const criticalNow = pushQueueScore("critical", now)
  const lowDelayed = pushQueueScore("low", now + 120_000)
  expect(criticalNow).toBeLessThan(lowDelayed)
})

test("legacy fifo scores remain below priority-aware scores", () => {
  expect(Date.now()).toBeLessThan(PUSH_QUEUE_LEGACY_SCORE_MAX)
  expect(pushQueueScore("critical", Date.now())).toBeGreaterThan(PUSH_QUEUE_LEGACY_SCORE_MAX)
})