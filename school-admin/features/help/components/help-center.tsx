"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { IconMail, IconPhone, IconSearch } from "@tabler/icons-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { notifyApiFailure } from "@/lib/notify"

import {
  fetchHelpCategories,
  fetchPlatformSupport,
  fetchFaqArticles,
  fetchRecentArticles,
  searchHelpArticles,
  type HelpArticleSummary,
  type HelpCategory,
  type PlatformSupport,
} from "../api"
import { sortHelpCategories } from "../config/category-order"

function ArticleList({ articles, empty }: { articles: HelpArticleSummary[]; empty: string }) {
  if (articles.length === 0) {
    return <p className="text-muted-foreground text-sm">{empty}</p>
  }
  return (
    <ul className="space-y-2">
      {articles.map((article) => (
        <li key={article.id}>
          <Link
            href={`/help/articles/${article.slug}`}
            className="hover:text-primary block rounded-md text-sm font-medium transition-colors"
          >
            {article.title}
          </Link>
          <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">{article.summary}</p>
        </li>
      ))}
    </ul>
  )
}

export function HelpCenter() {
  const [query, setQuery] = useState("")
  const [searchResults, setSearchResults] = useState<HelpArticleSummary[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [categories, setCategories] = useState<HelpCategory[]>([])
  const [recent, setRecent] = useState<HelpArticleSummary[]>([])
  const [faqs, setFaqs] = useState<HelpArticleSummary[]>([])
  const [support, setSupport] = useState<PlatformSupport | null>(null)

  const load = useCallback(async () => {
    try {
      const [catRes, recentRes, supportRes, faqRes] = await Promise.all([
        fetchHelpCategories(),
        fetchRecentArticles(),
        fetchPlatformSupport(),
        fetchFaqArticles(),
      ])
      setCategories(sortHelpCategories(catRes.categories))
      setRecent(recentRes.articles)
      setSupport(supportRes.support)
      setFaqs(faqRes.articles.slice(0, 5))
    } catch (caught) {
      notifyApiFailure(caught, "Help content could not be loaded")
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setSearchResults(null)
      return
    }
    const timer = setTimeout(() => {
      setSearching(true)
      void searchHelpArticles(q)
        .then((res) => setSearchResults(res.articles))
        .catch((caught) => notifyApiFailure(caught, "Search failed"))
        .finally(() => setSearching(false))
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  return (
    <div className="flex flex-col gap-8">
      <div className="max-w-xl">
        <div className="relative">
          <IconSearch className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search help articles and FAQs…"
            className="pl-9"
          />
        </div>
      </div>

      {query.trim() ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Search results</h2>
          {searching ? (
            <p className="text-muted-foreground text-sm">Searching…</p>
          ) : (
            <ArticleList
              articles={searchResults ?? []}
              empty={query.trim() ? "No articles match your search." : ""}
            />
          )}
        </section>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Browse by category</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <Card key={cat.id} className="shadow-md">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{cat.title}</CardTitle>
                    {cat.description ? <CardDescription>{cat.description}</CardDescription> : null}
                  </CardHeader>
                  <CardContent>
                    <Link
                      href={`/help/browse/${cat.slug}`}
                      className="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-8 items-center justify-center rounded-md border px-3 text-sm font-medium"
                    >
                      Browse articles
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              <h2 className="mb-3 text-lg font-semibold">Frequently asked questions</h2>
              <ArticleList articles={faqs} empty="No FAQs published yet." />
            </section>
            <section>
              <h2 className="mb-3 text-lg font-semibold">Recently updated</h2>
              <ArticleList articles={recent.slice(0, 6)} empty="No guides published yet." />
            </section>
          </div>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contact MMK Support</CardTitle>
          <CardDescription>Product help from the MMK team (not your school’s portal support).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          {support?.email ? (
            <a href={`mailto:${support.email}`} className="inline-flex items-center gap-2 hover:underline">
              <IconMail className="size-4" />
              {support.email}
            </a>
          ) : null}
          {support?.phone ? (
            <a href={`tel:${support.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 hover:underline">
              <IconPhone className="size-4" />
              {support.phone}
            </a>
          ) : null}
          {support?.availability ? <p className="text-muted-foreground">{support.availability}</p> : null}
          {!support?.email && !support?.phone ? (
            <p className="text-muted-foreground">Support contact is not configured.</p>
          ) : null}
          <Link
            href="/support/tickets"
            className="border-input bg-background hover:bg-accent hover:text-accent-foreground mt-2 inline-flex h-8 w-fit items-center justify-center rounded-md border px-3 text-sm font-medium"
          >
            Open support tickets
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}