import type { PublicSitePublishedWebsite } from "./types"

const NON_GALLERY_CATEGORIES = new Set(["testimonial", "hero"])

type MediaEntry = PublicSitePublishedWebsite["media"][string]

export function isPublicGalleryMedia(entry: MediaEntry): boolean {
  if (entry.mediaKind !== "image" || !entry.url) {
    return false
  }
  const category = entry.category.trim().toLowerCase()
  if (!category) {
    return true
  }
  return !NON_GALLERY_CATEGORIES.has(category)
}

export function publicGalleryMediaEntries(website: PublicSitePublishedWebsite) {
  return Object.entries(website.media).filter(([, entry]) => isPublicGalleryMedia(entry))
}