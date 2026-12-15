/** Portal asset categories stored in uploads but not shown on the public gallery page. */
const NON_GALLERY_MEDIA_CATEGORIES = new Set(["testimonial", "hero"])

export function isGalleryPortalMediaCategory(category: string | null | undefined): boolean {
  const normalized = (category ?? "").trim().toLowerCase()
  if (!normalized) {
    return true
  }
  return !NON_GALLERY_MEDIA_CATEGORIES.has(normalized)
}

export function skipPortalMediaLibraryOnUpload(category: string | null | undefined): boolean {
  const normalized = (category ?? "").trim().toLowerCase()
  return normalized === "testimonial" || normalized === "hero"
}