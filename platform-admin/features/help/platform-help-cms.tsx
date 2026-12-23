"use client"

import { useCallback, useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api"

type Category = { id: string; slug: string; title: string }
type ArticleRow = {
  id: string
  slug: string
  title: string
  status: string
  audiences: string[]
  updatedAt: string
  categoryTitle: string
}

type ArticleDetail = ArticleRow & {
  categoryId: string
  summary: string
  bodyMarkdown: string
  platforms: string
  readingMinutes: number
  isFaq: boolean
  keywords: string[]
  prerequisites: string | null
  relatedArticleIds: string[]
}

const AUDIENCES = ["school_admin", "portal_teacher", "portal_student", "portal_parent"] as const

export function PlatformHelpCmsPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [articles, setArticles] = useState<ArticleRow[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [form, setForm] = useState<Partial<ArticleDetail>>({})
  const [audienceSet, setAudienceSet] = useState<Set<string>>(new Set())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [catRes, artRes] = await Promise.all([
        api<{ categories: Category[] }>("/help/categories"),
        api<{ articles: ArticleRow[] }>("/help/articles"),
      ])
      setCategories(catRes.categories)
      setArticles(artRes.articles)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load help articles.")
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function openArticle(id: string) {
    const res = await api<{ article: ArticleDetail }>(`/help/articles/${id}`)
    setSelectedId(id)
    setForm(res.article)
    setAudienceSet(new Set(res.article.audiences))
  }

  function toggleAudience(value: string) {
    setAudienceSet((prev) => {
      const next = new Set(prev)
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return next
    })
  }

  async function save(publish?: boolean) {
    if (!form.categoryId || !form.slug || !form.title) return
    setPending(true)
    setError(null)
    try {
      const body = {
        categoryId: form.categoryId,
        slug: form.slug,
        title: form.title,
        summary: form.summary ?? "",
        bodyMarkdown: form.bodyMarkdown ?? "",
        audiences: [...audienceSet],
        platforms: form.platforms ?? "both",
        readingMinutes: form.readingMinutes ?? 3,
        moduleKey: "",
        keywords: form.keywords ?? [],
        prerequisites: form.prerequisites ?? "",
        isFaq: form.isFaq ?? false,
        relatedArticleIds: form.relatedArticleIds ?? [],
      }
      let id = selectedId
      if (id) {
        await api(`/help/articles/${id}`, { method: "PATCH", body: JSON.stringify(body) })
      } else {
        const created = await api<{ article: ArticleDetail }>("/help/articles", {
          method: "POST",
          body: JSON.stringify(body),
        })
        id = created.article.id
        setSelectedId(id)
      }
      if (publish && id) {
        await api(`/help/articles/${id}/publish`, { method: "POST", body: "{}" })
      }
      await load()
      if (id) await openArticle(id)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Articles</CardTitle>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedId(null)
              setForm({
                platforms: "both",
                readingMinutes: 3,
                isFaq: false,
                audiences: [],
              })
              setAudienceSet(new Set(["school_admin"]))
            }}
          >
            New
          </Button>
        </CardHeader>
        <CardContent className="max-h-[70vh] space-y-2 overflow-y-auto text-sm">
          {articles.map((row) => (
            <button
              key={row.id}
              type="button"
              className={`block w-full rounded-md px-2 py-1.5 text-left hover:bg-muted ${selectedId === row.id ? "bg-muted" : ""}`}
              onClick={() => void openArticle(row.id)}
            >
              <span className="font-medium">{row.title}</span>
              <span className="text-muted-foreground block text-xs">
                {row.status} · {row.categoryTitle}
              </span>
            </button>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{selectedId ? "Edit article" : "New article"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? <p className="text-destructive text-sm">{error}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Category</Label>
              <select
                className="border-input w-full rounded-md border px-2 py-2 text-sm"
                value={form.categoryId ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
              >
                <option value="">Select…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Slug</Label>
              <Input value={form.slug ?? ""} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Title</Label>
            <Input value={form.title ?? ""} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Summary</Label>
            <Textarea
              value={form.summary ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              rows={2}
            />
          </div>
          <div className="space-y-1">
            <Label>Body (markdown)</Label>
            <Textarea
              value={form.bodyMarkdown ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, bodyMarkdown: e.target.value }))}
              rows={12}
              className="font-mono text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {AUDIENCES.map((a) => (
              <Button
                key={a}
                type="button"
                size="sm"
                variant={audienceSet.has(a) ? "default" : "outline"}
                onClick={() => toggleAudience(a)}
              >
                {a}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending} onClick={() => void save(false)}>
              Save draft
            </Button>
            <Button disabled={pending} variant="secondary" onClick={() => void save(true)}>
              Save & publish
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}