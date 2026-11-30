import { expect, test } from "bun:test"

import { canParticipantSendMessage } from "./chat-permissions"

test("parent read-only member cannot send class group messages", () => {
  const policy = canParticipantSendMessage({
    conversationType: "CLASS_GROUP",
    participantRole: "read_only",
    messagingEnabled: true,
  })
  expect(policy.canSend).toBe(false)
  expect(policy.reason).toContain("class teacher")
})

test("class teacher admin can send class group messages", () => {
  const policy = canParticipantSendMessage({
    conversationType: "CLASS_GROUP",
    participantRole: "admin",
    messagingEnabled: true,
  })
  expect(policy.canSend).toBe(true)
})

test("private conversation members can send when messaging enabled", () => {
  expect(
    canParticipantSendMessage({
      conversationType: "PRIVATE",
      participantRole: "member",
      messagingEnabled: true,
    }).canSend,
  ).toBe(true)
})

test("messaging disabled blocks sends", () => {
  expect(
    canParticipantSendMessage({
      conversationType: "PRIVATE",
      participantRole: "member",
      messagingEnabled: false,
    }).canSend,
  ).toBe(false)
})