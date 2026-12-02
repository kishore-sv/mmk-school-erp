import { useMemo } from "react"

import { usePortalInboxOptional } from "../../hooks/use-portal-inbox"
import type { SettingsLink } from "./settings-hub"

/** Marks the Announcements row with a red dot when the inbox has unread items. */
export function useSettingsLinksWithAnnouncementBadge(links: SettingsLink[]): SettingsLink[] {
  const inbox = usePortalInboxOptional()
  const hasUnread = inbox?.hasUnreadAnnouncements ?? false
  return useMemo(
    () =>
      links.map((link) =>
        link.href.includes("/announcements") ? { ...link, showUnreadDot: hasUnread } : link,
      ),
    [links, hasUnread],
  )
}