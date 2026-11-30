import { PortalPageIntro } from "@/components/portal-page-intro"
import { PortalNotificationsInbox } from "@/features/notifications/portal-notifications-inbox"

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PortalPageIntro
        title="Notifications"
        description="Alerts and messages for your student account."
      />
      <PortalNotificationsInbox />
    </div>
  )
}
