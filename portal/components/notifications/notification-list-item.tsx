"use client"

import type { ReactNode } from "react"
import {
  IconBell,
  IconCalendar,
  IconCalendarX,
  IconSpeakerphone,
  IconUserCheck,
  IconMessage,
  IconSchool,
  IconWallet,
} from "@tabler/icons-react"

import {
  formatNotificationTimestamp,
  resolveNotificationVisual,
  type NotificationIconKey,
} from "./notification-visual"

const ICONS: Record<NotificationIconKey, typeof IconBell> = {
  bell: IconBell,
  calendar: IconCalendar,
  "calendar-x": IconCalendarX,
  "user-check": IconUserCheck,
  wallet: IconWallet,
  megaphone: IconSpeakerphone,
  message: IconMessage,
  "school-exam": IconSchool,
}

export type NotificationListItemProps = {
  title: string
  body: string
  createdAt: string
  readAt?: string | null
  type?: string | null
  iconKey?: string | null
  category?: string | null
  compact?: boolean
  className?: string
  unreadDotSurfaceClass?: string
  trailing?: ReactNode
  onClick?: () => void
}

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ")
}

export function NotificationListItem({
  title,
  body,
  createdAt,
  readAt,
  type,
  iconKey,
  category,
  compact = false,
  className,
  unreadDotSurfaceClass = "border-background",
  trailing,
  onClick,
}: NotificationListItemProps) {
  const visual = resolveNotificationVisual({ type, iconKey, category })
  const Icon = ICONS[visual.iconKey]
  const unread = !readAt
  const iconSize = compact ? "size-9" : "size-10"
  const glyphSize = compact ? "size-[18px]" : "size-5"

  const content = (
    <>
      <div className={cx("relative shrink-0", iconSize)}>
        <span
          className={cx(
            "flex size-full items-center justify-center rounded-full",
            visual.iconClass,
          )}
        >
          <Icon className={glyphSize} stroke={1.75} aria-hidden />
        </span>
        {unread ? (
          <span
            className={cx(
              "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 bg-emerald-500",
              unreadDotSurfaceClass,
            )}
            aria-hidden
          />
        ) : null}
      </div>
      <div className="min-w-0 flex-1 text-left">
        <p className={cx("text-sm font-medium leading-snug", unread ? "text-foreground" : "text-muted-foreground")}>
          {title}
        </p>
        <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs leading-relaxed">{body}</p>
        <p className="text-muted-foreground mt-1 text-[11px]">{formatNotificationTimestamp(createdAt)}</p>
      </div>
      {trailing ? <div className="shrink-0 self-center">{trailing}</div> : null}
    </>
  )

  const rowClass = cx(
    "flex w-full items-start gap-3 px-2 py-2.5 text-left transition-colors",
    onClick && "cursor-pointer hover:bg-muted/60",
    className,
  )

  if (onClick) {
    if (trailing) {
      return (
        <div
          role="button"
          tabIndex={0}
          className={rowClass}
          onClick={onClick}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault()
              onClick()
            }
          }}
        >
          {content}
        </div>
      )
    }
    return (
      <button type="button" className={rowClass} onClick={onClick}>
        {content}
      </button>
    )
  }

  return <div className={rowClass}>{content}</div>
}