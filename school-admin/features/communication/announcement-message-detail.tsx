"use client"

import { IconPaperclip } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import type { AnnouncementInboxDto } from "@/lib/announcements/types"
import { formatAnnouncementInboxDateTime } from "@/lib/format-display-date"

export function AnnouncementMessageDetail({
  item,
  onDownload,
}: {
  item: AnnouncementInboxDto
  onDownload: (attachmentId: string, displayName: string) => void
}) {
  const attachmentCount = item.attachments?.length ?? item.attachmentCount ?? 0
  const fromName = item.fromName ?? (item.scope === "platform" ? "MMK Platform" : "School")

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold leading-snug">{item.title}</h1>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <p className="text-sm font-medium text-foreground">{fromName}</p>
          <p className="text-muted-foreground text-xs">to me</p>
        </div>
        <p className="text-muted-foreground shrink-0 text-xs sm:text-sm">
          {formatAnnouncementInboxDateTime(item.publishedAt)}
        </p>
      </div>
      <AnnouncementBody text={item.body} />
      {attachmentCount > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">Attachments ({attachmentCount})</p>
          <ul className="space-y-2">
            {(item.attachments ?? []).map((file) => (
              <li key={file.id}>
                <Button
                  type="button"
                  variant="link"
                  className="h-auto px-0 text-sm"
                  onClick={() => onDownload(file.id, file.displayName)}
                >
                  <IconPaperclip className="size-4" />
                  {file.displayName}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {item.footer?.enabled ? (
        <footer className="pt-2">
          {item.footer.bodyText?.trim() ? (
            <p className="text-muted-foreground whitespace-pre-wrap text-sm leading-relaxed">{item.footer.bodyText}</p>
          ) : null}
          {item.footer.imageUrl ? (
            <div className={item.footer.bodyText?.trim() ? "mt-4" : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.footer.imageUrl} alt="" className="max-h-20 w-auto max-w-full object-contain" />
            </div>
          ) : null}
        </footer>
      ) : null}
    </div>
  )
}

function AnnouncementBody({ text }: { text: string }) {
  return <div className="whitespace-pre-wrap text-sm leading-relaxed">{text}</div>
}