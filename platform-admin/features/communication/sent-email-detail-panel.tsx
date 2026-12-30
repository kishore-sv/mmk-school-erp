"use client"

import { useEffect, useState } from "react"
import {
  IconArrowLeft,
  IconCopy,
  IconMailPlus,
  IconPaperclip,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import { EmailDeliveryStatus } from "@/features/communication/email-delivery-status"
import type { SentEmailDetail } from "@/lib/email/api"
import { fetchAttachmentDownload, fetchSentDetail } from "@/lib/email/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type Props = {
  emailId: string
  onComposeNew: () => void
  onBack?: () => void
  showBack?: boolean
}

function AddressBlock({ label, values }: { label: string; values: string[] }) {
  if (!values.length) {
    return null
  }
  return (
    <p className="text-sm">
      <span className="text-muted-foreground w-14 shrink-0 inline-block">{label}</span>
      <span className="break-all">{values.join(", ")}</span>
    </p>
  )
}

export function SentEmailDetailPanel({
  emailId,
  onComposeNew,
  onBack,
  showBack,
}: Props) {
  const [detail, setDetail] = useState<SentEmailDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [deliveryOpen, setDeliveryOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void fetchSentDetail(emailId)
      .then(({ email }) => {
        if (!cancelled) {
          setDetail(email)
        }
      })
      .catch((error) => notifyApiFailure(error, "Could not load email"))
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [emailId])

  async function copyPrimaryRecipient() {
    const address = detail?.to[0]
    if (!address) {
      return
    }
    try {
      await navigator.clipboard.writeText(address)
      notifySuccess("Copied recipient address.")
    } catch {
      notifyApiFailure(new Error("Clipboard unavailable."), "Could not copy")
    }
  }

  async function downloadAttachment(uploadId: string, fileName: string) {
    try {
      const { url } = await fetchAttachmentDownload(uploadId)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = fileName
      anchor.rel = "noopener"
      anchor.target = "_blank"
      anchor.click()
    } catch (error) {
      notifyApiFailure(error, "Could not download attachment")
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <Skeleton className="mb-4 h-8 w-2/3" />
        <Skeleton className="mb-2 h-4 w-full" />
        <Skeleton className="mb-6 h-4 w-1/2" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-sm">
        Could not load this email.
      </div>
    )
  }

  const fromLabel = `${detail.from.displayName} <${detail.from.address}>`
  const sentWhen = detail.sentAt ?? detail.createdAt

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-3">
        {showBack ? (
          <Button type="button" variant="ghost" size="sm" onClick={onBack}>
            <IconArrowLeft className="size-4" />
            Back
          </Button>
        ) : null}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold">{detail.subject || "(No subject)"}</h2>
        </div>
        <div className="flex flex-wrap gap-1">
          <Button type="button" size="sm" variant="outline" onClick={onComposeNew}>
            <IconMailPlus className="size-4" />
            Compose new
          </Button>
          {detail.to[0] ? (
            <Button type="button" size="sm" variant="outline" onClick={() => void copyPrimaryRecipient()}>
              <IconCopy className="size-4" />
              Copy recipient
            </Button>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        <div className="space-y-3 border-b pb-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <EmailDeliveryStatus status={detail.status} />
            <span className="text-muted-foreground text-xs">
              Sent {formatDisplayDateTime(sentWhen)}
            </span>
            {detail.deliveryDelayed ? (
              <span className="text-xs text-amber-600 dark:text-amber-400">Delivery delayed</span>
            ) : null}
          </div>
          <p>
            <span className="text-muted-foreground inline-block w-14">From</span>
            <span className="break-all">{fromLabel}</span>
          </p>
          <AddressBlock label="To" values={detail.to} />
          <AddressBlock label="Cc" values={detail.cc} />
          <AddressBlock label="Bcc" values={detail.bcc} />
          {detail.replyTo ? (
            <p>
              <span className="text-muted-foreground inline-block w-14">Reply-To</span>
              <span className="break-all">{detail.replyTo}</span>
            </p>
          ) : null}
        </div>

        {detail.attachments.length > 0 ? (
          <ul className="my-4 flex flex-wrap gap-2">
            {detail.attachments.map((file) => (
              <li key={file.id}>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  onClick={() =>
                    void downloadAttachment(file.storageUploadId, file.originalFilename)
                  }
                >
                  <IconPaperclip className="size-3.5" />
                  {file.originalFilename}
                  <span className="text-muted-foreground text-xs">
                    ({Math.round(file.fileSize / 1024)} KB)
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        <div
          className="prose prose-sm dark:prose-invert max-w-none py-2"
          dangerouslySetInnerHTML={{ __html: detail.htmlBody }}
        />

        <Collapsible open={deliveryOpen} onOpenChange={setDeliveryOpen} className="mt-6 border-t pt-4">
          <CollapsibleTrigger
            render={<Button type="button" variant="ghost" size="sm" className="h-8 px-2" />}
          >
            Delivery details
          </CollapsibleTrigger>
          <CollapsibleContent className="text-muted-foreground mt-3 space-y-2 text-sm">
            {detail.resendEmailId ? (
              <p>
                <span className="text-foreground font-medium">Provider ID:</span>{" "}
                {detail.resendEmailId}
              </p>
            ) : null}
            {detail.queueStatus ? (
              <p>
                <span className="text-foreground font-medium">Queue:</span> {detail.queueStatus}
              </p>
            ) : null}
            {detail.lastError ? (
              <p className="text-destructive">
                <span className="font-medium">Error:</span> {detail.lastError}
              </p>
            ) : null}
            {detail.deliveredAt ? (
              <p>Delivered {formatDisplayDateTime(detail.deliveredAt)}</p>
            ) : null}
            {detail.webhookEvents.length > 0 ? (
              <ul className="space-y-1">
                {detail.webhookEvents.map((event, index) => (
                  <li key={`${event.eventType}-${index}`}>
                    {formatDisplayDateTime(event.createdAt)} — {event.eventType}
                    {event.processError ? ` (${event.processError})` : ""}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No webhook events recorded yet.</p>
            )}
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  )
}