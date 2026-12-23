import { ModuleScreen } from "@/components/module-screen"
import { HelpCategoryPage } from "@/features/help/help-category-page"
import { navigationSection } from "@/lib/navigation"

const section = navigationSection("/help")!

export default async function HelpCategoryRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return (
    <ModuleScreen
      title="Help & Documentation"
      description={section.description}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Help & Documentation", href: "/help" },
        { label: "Category" },
      ]}
    >
      <HelpCategoryPage slug={slug} />
    </ModuleScreen>
  )
}