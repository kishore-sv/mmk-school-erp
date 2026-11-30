import { PortalPageIntro } from "@/components/portal-page-intro"
import { PortalAnnouncementsInbox } from "@/features/announcements/portal-announcements-inbox"

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const announcementId = typeof params.announcementId === "string" ? params.announcementId : null
  return (
    <div className="flex flex-col gap-6">
      <PortalPageIntro title="Announcements" description="School and platform announcements for your account." />
      <PortalAnnouncementsInbox initialAnnouncementId={announcementId} />
    </div>
  )
}