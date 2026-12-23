import { PortalHelpArticleView } from "@/features/help/portal-help-article"

export default async function StudentHelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <PortalHelpArticleView role="student" slug={slug} />
}