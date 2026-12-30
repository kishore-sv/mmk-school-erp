import { ModuleScreen } from "@/components/module-screen"
import { HelpCenter } from "@/features/help"
import { navigationSection } from "@/lib/navigation"

const section = navigationSection("/support/tickets")!

export default function HelpPage() {
  return (
    <ModuleScreen
      title="Help & Documentation"
      description="Find guides, instructions and answers to help you manage your school efficiently."
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Support", href: "/support/tickets" },
        { label: "Help & Documentation" },
      ]}
    >
      <HelpCenter />
    </ModuleScreen>
  )
}