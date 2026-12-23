import { PortalHelpArticleView } from "@/features/help/portal-help-article"

export default async function TeacherHelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <PortalHelpArticleView role="teacher" slug={slug} />
}