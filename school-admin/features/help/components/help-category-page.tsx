"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { notifyApiFailure } from "@/lib/notify"

import { fetchArticlesByCategory, fetchHelpCategories, type HelpArticleSummary } from "../api"
import { sortSchoolSetupArticles } from "../config/school-setup-article-order"

export function HelpCategoryPage({ slug }: { slug: string }) {
  const [title, setTitle] = useState(slug)
  const [articles, setArticles] = useState<HelpArticleSummary[]>([])

  useEffect(() => {
    void fetchHelpCategories()
      .then((res) => {
        const cat = res.categories.find((c) => c.slug === slug)
        if (cat) setTitle(cat.title)
      })
      .catch(() => undefined)
    void fetchArticlesByCategory(slug)
      .then((res) => {
        const list =
          slug === "admin-school-setup" ? sortSchoolSetupArticles(res.articles) : res.articles
        setArticles(list)
      })
      .catch((caught) => notifyApiFailure(caught, "Articles could not be loaded"))
  }, [slug])

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div className="text-muted-foreground text-sm">
        <Link href="/help" className="hover:text-foreground">
          Help & Documentation
        </Link>
        <span className="mx-2">/</span>
        <span>{title}</span>
      </div>
      <h1 className="text-xl font-semibold">{title}</h1>
      {articles.length === 0 ? (
        <p className="text-muted-foreground text-sm">No published articles in this category yet.</p>
      ) : (
        <ul>
          {articles.map((article) => (
            <Link
              href={`/help/articles/${article.slug}`}
              key={article.id}
              className="hover:bg-muted hover:scale-102 transition-all duration-300 group block rounded-md h-fit w-full p-2"
            >
              <li>
                <p className="font-medium">{article.title}</p>
                <p className="text-muted-foreground group-hover:text-foreground text-sm transition-all duration-300">
                  {article.summary}
                </p>
              </li>
            </Link>
          ))}
        </ul>
      )}
    </div>
  )
}