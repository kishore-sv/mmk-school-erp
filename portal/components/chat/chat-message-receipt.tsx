import { IconChecks } from "@tabler/icons-react"

import { isOutgoingMessageSeenByPeer } from "@/lib/chat/message-read-receipt"
import { cn } from "@/lib/utils"

type ChatMessageReceiptProps = {
  messageCreatedAt: string
  peerLastReadAt: string | null
  className?: string
}

export function ChatMessageReceipt({ messageCreatedAt, peerLastReadAt, className }: ChatMessageReceiptProps) {
  const seen = isOutgoingMessageSeenByPeer(messageCreatedAt, peerLastReadAt)
  return (
    <IconChecks
      className={cn("size-3.5 shrink-0", seen ? "text-primary-foreground" : "text-primary-foreground/40", className)}
      aria-hidden
    />
  )
}