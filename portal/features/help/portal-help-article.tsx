"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { fetchHelpArticle, type PortalHelpArticleDetail } from "@/lib/help/api"

import { HelpMarkdown } from "./help-markdown"

export function PortalHelpArticleView({
  role,
  slug,
}: {
  role: "teacher" | "student" | "parent"
  slug: string
}) {
  const base = role === "teacher" ? "/teacher" : role === "student" ? "/student" : "/parent"
  const [article, setArticle] = useState<PortalHelpArticleDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void fetchHelpArticle(slug)
      .then((res) => setArticle(res.article))
      .catch(() => setArticle(null))
      .finally(() => setLoading(false))
  }, [slug])

  if (loading) {
    return <p className="text-muted-foreground text-sm">Loading…</p>
  }
  if (!article) {
    return <p className="text-muted-foreground text-sm">Article not found.</p>
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link href={`${base}/help`} className="text-muted-foreground text-sm hover:underline">
        ← Help & Support
      </Link>
      <div>
        <h1 className="text-xl font-semibold">{article.title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{article.summary}</p>
      </div>
      <HelpMarkdown content={article.bodyMarkdown} />
    </div>
  )
}