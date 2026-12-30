"use client"

import { useState } from "react"

import { EmailComposer } from "@/features/communication/email-composer"
import { SentEmailDetailPanel } from "@/features/communication/sent-email-detail-panel"
import { SentEmailListPanel } from "@/features/communication/sent-email-list-panel"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

type Props = {
  sentRefresh: number
  senderRefresh: number
  onEmailSent: () => void
  onOpenAddSender: () => void
  className?: string
}

type MobilePane = "list" | "right"

export function EmailWorkspace({
  sentRefresh,
  senderRefresh,
  onEmailSent,
  onOpenAddSender,
  className,
}: Props) {
  const isMobile = useIsMobile()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [composeToken, setComposeToken] = useState(0)
  const [mobilePane, setMobilePane] = useState<MobilePane>("list")

  function openCompose() {
    setSelectedId(null)
    setComposeToken((n) => n + 1)
    if (isMobile) {
      setMobilePane("right")
    }
  }

  function selectEmail(id: string) {
    setSelectedId(id)
    if (isMobile) {
      setMobilePane("right")
    }
  }

  function backToList() {
    setMobilePane("list")
  }

  const showList = !isMobile || mobilePane === "list"
  const showRight = !isMobile || mobilePane === "right"

  return (
    <div
      className={cn(
        "border-input flex h-full min-h-0 overflow-hidden rounded-lg border bg-background",
        isMobile ? "flex-col" : "flex-row",
        className,
      )}
    >
      {showList ? (
        <SentEmailListPanel
          className={cn(
            "h-full min-h-0",
            isMobile ? "w-full flex-1 border-r-0" : "w-[35%] min-w-[240px] max-w-[420px]",
          )}
          selectedId={selectedId}
          onSelect={selectEmail}
          onCompose={openCompose}
          refreshToken={sentRefresh}
        />
      ) : null}

      {showRight ? (
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
          {selectedId ? (
            <SentEmailDetailPanel
              emailId={selectedId}
              onComposeNew={openCompose}
              onBack={backToList}
              showBack={isMobile}
            />
          ) : (
            <EmailComposer
              onSent={() => {
                onEmailSent()
                if (isMobile) {
                  setMobilePane("list")
                }
              }}
              onOpenAddSender={onOpenAddSender}
              refreshToken={senderRefresh}
              resetToken={composeToken}
              onBack={backToList}
              showBack={isMobile}
            />
          )}
        </div>
      ) : null}
    </div>
  )
}