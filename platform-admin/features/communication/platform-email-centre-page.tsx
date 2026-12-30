"use client"

import { useCallback, useEffect, useState } from "react"

import { EmailCentreSummary } from "@/features/communication/email-centre-summary"
import { EmailWorkspace } from "@/features/communication/email-workspace"
import { ManageSendersDialog } from "@/features/communication/manage-senders-dialog"
import type { EmailCentreStats } from "@/lib/email/api"
import { fetchStats } from "@/lib/email/api"
import { notifyApiFailure } from "@/lib/notify"

export function PlatformEmailCentrePage() {
  const [stats, setStats] = useState<EmailCentreStats | null>(null)
  const [sendersOpen, setSendersOpen] = useState(false)
  const [senderRefresh, setSenderRefresh] = useState(0)
  const [sentRefresh, setSentRefresh] = useState(0)

  const loadStats = useCallback(async () => {
    try {
      const { stats: data } = await fetchStats()
      setStats(data)
    } catch (error) {
      notifyApiFailure(error, "Could not load stats")
    }
  }, [])

  useEffect(() => {
    void loadStats()
  }, [loadStats, sentRefresh])

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <EmailWorkspace
        className="min-h-0 flex-1"
        sentRefresh={sentRefresh}
        senderRefresh={senderRefresh}
        onOpenAddSender={() => setSendersOpen(true)}
        onEmailSent={() => {
          setSentRefresh((n) => n + 1)
          void loadStats()
        }}
      />
      <EmailCentreSummary stats={stats} onManageSenders={() => setSendersOpen(true)} />
      <ManageSendersDialog
        open={sendersOpen}
        onOpenChange={setSendersOpen}
        onSendersChange={() => setSenderRefresh((n) => n + 1)}
      />
    </div>
  )
}