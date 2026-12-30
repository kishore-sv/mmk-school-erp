import { notFound } from "next/navigation"

import { PageHeader } from "@/components/page-header"
import { PlatformAnalyticsPage } from "@/features/analytics/platform-analytics-page"
import { PlatformAnnouncementsPage } from "@/features/announcements/platform-announcements-page"
import { PlatformAuditLog } from "@/features/audit/platform-audit-log"
import { PlatformHealthPage } from "@/features/monitoring/platform-health-page"
import { PlatformQueuesPage } from "@/features/monitoring/platform-queues-page"
import { PlatformSettingsPage } from "@/features/settings/platform-settings-page"
import { PlatformHelpCmsPage } from "@/features/help/platform-help-cms"
import { PlatformSupportTicketsPage } from "@/features/support/platform-support-tickets-page"
import { sectionTitles } from "@/lib/page-titles"

export default async function SectionPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  if (slug === "requests" || slug === "users" || slug === "usage") {
    notFound()
  }
  const title = sectionTitles[slug] ?? "Unavailable"
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={title}
        crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: title }]}
      />
      {slug === "announcements" ? (
        <PlatformAnnouncementsPage />
      ) : slug === "analytics" ? (
        <PlatformAnalyticsPage />
      ) : slug === "audit" ? (
        <PlatformAuditLog />
      ) : slug === "settings" ? (
        <PlatformSettingsPage />
      ) : slug === "health" ? (
        <PlatformHealthPage />
      ) : slug === "queues" ? (
        <PlatformQueuesPage />
      ) : slug === "help-articles" ? (
        <PlatformHelpCmsPage />
      ) : slug === "tickets" ? (
        <PlatformSupportTicketsPage />
      ) : (
        <div className="rounded-xl border p-8">
          <p className="font-medium">This section is not available yet.</p>
          <p className="text-muted-foreground mt-1 text-sm">
            It is reserved in the platform navigation. No records or actions are available here.
          </p>
        </div>
      )}
    </div>
  )
}
