import { ModuleScreen } from "@/components/module-screen"
import { HelpCenter } from "@/features/help/help-center"
import { navigationSection } from "@/lib/navigation"

const section = navigationSection("/help")!

export default function HelpPage() {
  return (
    <ModuleScreen
      title="Help & Documentation"
      description="Find guides, instructions and answers to help you manage your school efficiently."
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: section.title },
      ]}
    >
      <HelpCenter />
    </ModuleScreen>
  )
}