"use client"

import { useSearchParams } from "next/navigation"

import { AnnouncementInboxPanel } from "./announcement-inbox-panel"

export function PlatformAnnouncementsInbox() {
  const params = useSearchParams()
  const announcementId = params.get("announcementId")
  return <AnnouncementInboxPanel scopeFilter="platform" initialAnnouncementId={announcementId} />
}