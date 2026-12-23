import { ModuleScreen } from "@/components/module-screen"
import { HelpArticlePage } from "@/features/help/help-article-page"
import { navigationSection } from "@/lib/navigation"

const section = navigationSection("/help")!

export default async function HelpArticleRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return (
    <ModuleScreen
      title="Help & Documentation"
      description={section.description}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Help & Documentation", href: "/help" },
        { label: "Article" },
      ]}
    >
      <HelpArticlePage slug={slug} />
    </ModuleScreen>
  )
}