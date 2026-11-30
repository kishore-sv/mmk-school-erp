export function canParticipantSendMessage(input: {
  conversationType: "PRIVATE" | "CLASS_GROUP" | null
  participantRole: "member" | "admin" | "read_only"
  messagingEnabled: boolean
}): { canSend: boolean; reason: string | null } {
  if (!input.messagingEnabled) {
    return { canSend: false, reason: "Messaging is closed for this academic period." }
  }
  if (input.conversationType === "CLASS_GROUP" && input.participantRole === "read_only") {
    return { canSend: false, reason: "Only the class teacher can send messages in this group." }
  }
  return { canSend: true, reason: null }
}