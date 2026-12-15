"use client"

import { useMemo, useState } from "react"
import { publicGalleryMediaEntries, type PublicSitePublishedWebsite } from "@/lib/public-site"

import { GalleryLightbox } from "@/features/public-site/gallery-lightbox"
import { PageSection } from "@/features/public-site/pages/page-section"
import { cn } from "@/lib/utils"

export function GalleryPage({ website }: { website: PublicSitePublishedWebsite }) {
  const items = useMemo(() => {
    return publicGalleryMediaEntries(website).map(([id, entry]) => ({ id, ...entry }))
  }, [website.media])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const item of items) {
      if (item.category.trim()) {
        set.add(item.category.trim())
      }
    }
    return ["All", ...Array.from(set).sort()]
  }, [items])

  const [category, setCategory] = useState("All")
  const filtered = category === "All" ? items : items.filter((item) => item.category === category)
  const [lightboxId, setLightboxId] = useState<string | null>(null)

  return (
    <PageSection title="Gallery">
      {categories.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {categories.map((value) => (
            <button
              key={value}
              type="button"
              className={cn(
                "rounded-full border px-3 py-1 text-sm",
                category === value ? "bg-primary text-primary-foreground border-transparent" : "bg-background",
              )}
              onClick={() => setCategory(value)}
            >
              {value}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {filtered.map((item) => (
          <figure key={item.id} className="overflow-hidden rounded-lg border bg-muted">
            <button
              type="button"
              className="block w-full cursor-zoom-in transition-opacity hover:opacity-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none"
              onClick={() => setLightboxId(item.id)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={item.alt || item.caption}
                className="aspect-square w-full object-cover"
                loading="lazy"
                decoding="async"
              />
              <span className="sr-only">View full screen</span>
            </button>
            {item.caption ? <figcaption className="p-2 text-xs text-muted-foreground">{item.caption}</figcaption> : null}
          </figure>
        ))}
      </div>
      <GalleryLightbox items={filtered} activeId={lightboxId} onActiveIdChange={setLightboxId} />
      {filtered.length === 0 ? <p className="text-muted-foreground text-sm">No gallery images are published yet.</p> : null}
    </PageSection>
  )
}
