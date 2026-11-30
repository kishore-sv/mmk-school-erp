import { ModuleScreen } from "@/components/module-screen"
import { HelpCenter } from "@/features/help/help-center"
import { navigationSection } from "@/lib/navigation"

const section = navigationSection("/help")!

export default function HelpPage() {
  return (
    <ModuleScreen
      title={section.title}
      description={section.description}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: section.title },
      ]}
    >
      <HelpCenter />
    </ModuleScreen>
  )
}