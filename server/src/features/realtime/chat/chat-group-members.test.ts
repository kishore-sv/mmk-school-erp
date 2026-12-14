import { expect, test } from "bun:test"

import { canParticipantSendMessage } from "./chat-permissions"

test("parents remain read-only in class groups after member management feature", () => {
    const policy = canParticipantSendMessage({
      conversationType: "CLASS_GROUP",
      participantRole: "read_only",
      messagingEnabled: true,
    })
  expect(policy.canSend).toBe(false)
})

test("group admin teachers can still send in class groups", () => {
    const policy = canParticipantSendMessage({
      conversationType: "CLASS_GROUP",
      participantRole: "admin",
      messagingEnabled: true,
    })
  expect(policy.canSend).toBe(true)
})