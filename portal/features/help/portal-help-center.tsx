"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { IconSearch } from "@tabler/icons-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  fetchHelpSummary,
  searchHelpArticles,
  type PortalHelpArticle,
  type PortalHelpSummary,
  type PortalSupportContact,
} from "@/lib/help/api"

import { SupportContactCard } from "./components/support-contact-card"

const ROLE_BASE: Record<"teacher" | "student" | "parent", string> = {
  teacher: "/teacher",
  student: "/student",
  parent: "/parent",
}

function FaqList({
  articles,
  role,
}: {
  articles: PortalHelpArticle[]
  role: "teacher" | "student" | "parent"
}) {
  const base = ROLE_BASE[role]
  if (articles.length === 0) {
    return <p className="text-muted-foreground text-sm">No FAQs match your search.</p>
  }
  return (
    <ul className="space-y-3">
      {articles.map((article) => (
        <li key={article.id}>
          <p className="font-medium">{article.title}</p>
          <p className="text-muted-foreground text-sm">{article.summary}</p>
          <Link href={`${base}/help/articles/${article.slug}`} className="text-primary mt-1 inline-block text-sm hover:underline">
            Read full article
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function PortalHelpCenter({ role }: { role: "teacher" | "student" | "parent" }) {
  const base = ROLE_BASE[role]
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchResults, setSearchResults] = useState<PortalHelpArticle[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [categories, setCategories] = useState<PortalHelpSummary["categories"]>([])
  const [faqs, setFaqs] = useState<PortalHelpArticle[]>([])
  const [contact, setContact] = useState<PortalSupportContact>({})

  useEffect(() => {
    void fetchHelpSummary()
      .then((data) => {
        setCategories(data.categories)
        setFaqs(data.faqs)
        setContact(data.contact)
      })
      .catch(() => setError("Help content could not be loaded."))
      .finally(() => setLoading(false))
  }, [])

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
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false))
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  if (loading) {
    return <p className="text-muted-foreground text-sm">Loading help…</p>
  }
  if (error) {
    return <p className="text-destructive text-sm">{error}</p>
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="relative max-w-md">
        <IconSearch className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search help articles and FAQs"
          className="pl-9"
        />
      </div>

      {query.trim() ? (
        <section>
          <h2 className="mb-2 text-base font-semibold">Search results</h2>
          {searching ? (
            <p className="text-muted-foreground text-sm">Searching…</p>
          ) : searchResults && searchResults.length === 0 ? (
            <p className="text-muted-foreground text-sm">No articles found. Try different keywords.</p>
          ) : (
            <FaqList articles={searchResults ?? []} role={role} />
          )}
        </section>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-base font-semibold">Quick help categories</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {categories.map((cat) => (
                <Card key={cat.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{cat.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {cat.articles.slice(0, 3).map((article) => (
                      <Link
                        key={article.id}
                        href={`${base}/help/articles/${article.slug}`}
                        className="text-primary block hover:underline"
                      >
                        {article.title}
                      </Link>
                    ))}
                    {cat.articles.length === 0 ? (
                      <p className="text-muted-foreground text-xs">No articles yet.</p>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold">FAQs</h2>
            <FaqList articles={faqs} role={role} />
          </section>
        </>
      )}

      <SupportContactCard contact={contact} />
    </div>
  )
}

export function PortalHelpView({
  role,
  title,
  description,
}: {
  role: "teacher" | "student" | "parent"
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>
      <PortalHelpCenter role={role} />
    </div>
  )
}