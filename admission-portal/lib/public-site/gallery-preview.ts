import { isPublicGalleryMedia, publicGalleryMediaEntries } from "./gallery-media"
import type { PublicSitePublishedWebsite } from "./types"

export type HomeGalleryPreviewItem = {
  id: string
  url: string
  alt: string
  caption: string
  storageKey: string
}


/** Images for the home page gallery teaser; falls back to published gallery images when preview IDs are missing or stale. */
export function homeGalleryPreviewItems(website: PublicSitePublishedWebsite, limit = 8): HomeGalleryPreviewItem[] {
  const { mediaIds } = website.home.galleryPreview
  const fromIds = mediaIds
    .map((id) => {
      const entry = website.media[id]
      if (!entry || !isPublicGalleryMedia(entry)) {
        return null
      }
      return {
        id,
        url: entry.url,
        alt: entry.alt || entry.caption,
        caption: entry.caption,
        storageKey: entry.storageKey,
      }
    })
    .filter((item): item is HomeGalleryPreviewItem => item !== null)

  if (fromIds.length > 0) {
    return fromIds.slice(0, limit)
  }

  return publicGalleryMediaEntries(website)
    .map(([id, entry]) => ({
      id,
      url: entry.url,
      alt: entry.alt || entry.caption,
      caption: entry.caption,
      storageKey: entry.storageKey,
    }))
    .slice(0, limit)
}