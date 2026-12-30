import { ModuleScreen } from "@/components/module-screen"
import { SupportTicketsPage } from "@/features/support/support-tickets-page"
import { navigationSection } from "@/lib/navigation"

const section = navigationSection("/support/tickets")!
const ticketsItem = section.items.find((item) => item.href === "/support/tickets")

export default function SupportTicketsRoute() {
  return (
    <ModuleScreen
      title="Support Tickets"
      description="Report an issue or contact the MMK support team. Track your submitted tickets and their progress here."
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: section.title, href: section.href },
        { label: ticketsItem?.title ?? "Support Tickets" },
      ]}
    >
      <SupportTicketsPage />
    </ModuleScreen>
  )
}