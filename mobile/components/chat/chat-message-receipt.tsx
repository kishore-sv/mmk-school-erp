import { Ionicons } from "@expo/vector-icons"

import { isOutgoingMessageSeenByPeer } from "../../lib/chat/message-read-receipt"

/** Matches web `text-primary-foreground` / `text-primary-foreground/40`. */
const SEEN_COLOR = "#FFFFFF"
const UNSEEN_COLOR = "rgba(255, 255, 255, 0.4)"

type ChatMessageReceiptProps = {
  messageCreatedAt: string
  peerLastReadAt: string | null
}

export function ChatMessageReceipt({ messageCreatedAt, peerLastReadAt }: ChatMessageReceiptProps) {
  const seen = isOutgoingMessageSeenByPeer(messageCreatedAt, peerLastReadAt)
  return (
    <Ionicons
      name="checkmark-done"
      size={14}
      color={seen ? SEEN_COLOR : UNSEEN_COLOR}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  )
}