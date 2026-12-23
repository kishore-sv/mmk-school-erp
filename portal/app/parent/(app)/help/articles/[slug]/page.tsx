import { PortalHelpArticleView } from "@/features/help/portal-help-article"

export default async function ParentHelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <PortalHelpArticleView role="parent" slug={slug} />
}