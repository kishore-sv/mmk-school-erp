"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

import { fetchHelpArticle, submitArticleFeedback, type HelpArticleDetail } from "./help-api"
import { HelpArticleTutorialVideos } from "./help-article-tutorial-videos"
import { HelpMarkdown } from "./help-markdown"

export function HelpArticlePage({ slug }: { slug: string }) {
  const [article, setArticle] = useState<HelpArticleDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [feedbackComment, setFeedbackComment] = useState("")
  const [feedbackSent, setFeedbackSent] = useState(false)

  useEffect(() => {
    void fetchHelpArticle(slug)
      .then((res) => setArticle(res.article))
      .catch((caught) => notifyApiFailure(caught, "Article could not be loaded"))
      .finally(() => setLoading(false))
  }, [slug])

  async function sendFeedback(helpful: boolean) {
    if (!article) return
    try {
      await submitArticleFeedback(article.id, helpful, feedbackComment)
      setFeedbackSent(true)
      notifySuccess("Thank you for your feedback.")
    } catch (caught) {
      notifyApiFailure(caught, "Feedback could not be saved")
    }
  }

  if (loading) {
    return <p className="text-muted-foreground text-sm">Loading article…</p>
  }
  if (!article) {
    return <p className="text-muted-foreground text-sm">Article not found.</p>
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="text-muted-foreground text-sm">
        <Link href="/help" className="hover:text-foreground">
          Help & Documentation
        </Link>
        <span className="mx-2">/</span>
        <Link href={`/help/browse/${article.categorySlug}`} className="hover:text-foreground">
          {article.categoryTitle}
        </Link>
      </div>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{article.title}</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          {article.readingMinutes} min read · Updated {new Date(article.updatedAt).toLocaleDateString()}
        </p>
        <p className="mt-3 text-sm">{article.summary}</p>
        {article.appHref ? (
          <div className="mt-4">
            <Button type="button" variant="outline" size="sm" nativeButton={false} render={<Link href={article.appHref} />}>
              Open {article.title} in School Admin
            </Button>
          </div>
        ) : null}
      </div>
      <HelpArticleTutorialVideos articleSlug={article.slug} />
      {article.prerequisites ? (
        <div className="rounded-lg border bg-muted/30 p-4 text-sm">
          <p className="font-medium">Before you begin</p>
          <p className="text-muted-foreground mt-1 whitespace-pre-wrap">{article.prerequisites}</p>
        </div>
      ) : null}
      <HelpMarkdown content={article.bodyMarkdown} />
      {article.related.length > 0 ? (
        <section>
          <h2 className="mb-2 text-base font-semibold">Related articles</h2>
          <ul className="list-inside list-disc space-y-1 text-sm">
            {article.related.map((rel) => (
              <li key={rel.id}>
                <Link href={`/help/articles/${rel.slug}`} className="hover:underline">
                  {rel.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="rounded-lg border p-4 shadow-sm">
        <p className="font-medium">Was this guide helpful?</p>
        {feedbackSent ? (
          <p className="text-muted-foreground mt-2 text-sm">Thanks - your response was recorded.</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={() => void sendFeedback(true)}>
                Yes
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void sendFeedback(false)}>
                No
              </Button>
            </div>
            <Textarea
              placeholder="Optional comment"
              value={feedbackComment}
              onChange={(e) => setFeedbackComment(e.target.value)}
              rows={2}
              className="max-h-28"
            />
          </div>
        )}
      </section>
    </div>
  )
}