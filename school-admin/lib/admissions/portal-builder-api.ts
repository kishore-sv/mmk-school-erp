import { api } from "@/lib/api"

export type PortalBuilderState = {
  school: { name: string; schoolCode: string }
  urls: { defaultMmk: string; publicUrl: string }
  publication: {
    hasPublished: boolean
    hasUnpublishedChanges: boolean
    publishedAt: string | null
    draftUpdatedAt: string
    publicationVersion: number
    publishedFormVersion: number
  }
  draft: {
    website: Record<string, unknown>
    formConfig: Record<string, unknown>
    settings: Record<string, unknown>
  }
  published: {
    website: Record<string, unknown> | null
    formConfig: Record<string, unknown> | null
    settings: Record<string, unknown> | null
  }
  templates: Array<{ id: string; name: string; description: string; thumbnailAccent: string }>
  academicYears: Array<{
    id: string
    name: string
    status: string
    admissionStartDate: string | null
    admissionEndDate: string | null
  }>
  grades: Array<{ id: string; name: string; displayOrder: number }>
  cycles: Array<Record<string, unknown>>
  domains: Array<Record<string, unknown>>
}

export async function probeAdmissionPortalBuilderApi(): Promise<"available" | "unavailable"> {
  try {
    await api<PortalBuilderState>("/admission-portal-builder")
    return "available"
  } catch (error) {
    const status = (error as { status?: number }).status
    if (status === 404 || status === 501) {
      return "unavailable"
    }
    throw error
  }
}

export async function fetchPortalBuilderState() {
  return api<PortalBuilderState>("/admission-portal-builder")
}

export async function savePortalBuilderDraft(body: Record<string, unknown>) {
  return api<{ draftUpdatedAt: string; hasUnpublishedChanges: boolean }>("/admission-portal-builder/draft", {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}

export async function publishPortalBuilder() {
  return api<{
    publishedAt: string
    publicationVersion: number
    publishedFormVersion: number
    liveSiteCacheInvalidated?: boolean
  }>("/admission-portal-builder/publish", { method: "POST" })
}

export async function upsertAdmissionCycle(body: Record<string, unknown>) {
  return api<Record<string, unknown>>("/admission-portal-builder/cycles", {
    method: "PUT",
    body: JSON.stringify(body),
  })
}

export async function addAdmissionDomain(hostname: string) {
  return api<Record<string, unknown>>("/admission-portal-builder/domains", {
    method: "POST",
    body: JSON.stringify({ hostname }),
  })
}

export async function verifyAdmissionDomain(id: string) {
  return api<Record<string, unknown>>(`/admission-portal-builder/domains/${id}/verify`, { method: "POST" })
}

export async function setPrimaryAdmissionDomain(id: string) {
  return api<Record<string, unknown>>(`/admission-portal-builder/domains/${id}/primary`, { method: "POST" })
}

export async function deleteAdmissionDomain(id: string) {
  return api<{ ok: boolean }>(`/admission-portal-builder/domains/${id}`, { method: "DELETE" })
}

export type PortalWebsiteMediaItem = {
  id: string
  category: string
  caption: string
  altText: string
  sortOrder: number
  visible: boolean
  mediaKind: string
  storageUploadId: string
  storageKey: string
  url: string | null
  contentType: string
  archivedAt: string | null
}

export async function fetchWebsiteMedia() {
  return api<{ media: PortalWebsiteMediaItem[] }>("/admission-portal-builder/website/media")
}

export async function patchWebsiteMedia(
  id: string,
  body: Partial<Pick<PortalWebsiteMediaItem, "category" | "caption" | "altText" | "sortOrder" | "visible">>,
) {
  return api<{ ok: boolean }>(`/admission-portal-builder/website/media/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}

export async function archiveWebsiteMedia(id: string) {
  return api<{ ok: boolean }>(`/admission-portal-builder/website/media/${id}/archive`, { method: "POST" })
}

export async function fetchWebsiteFacilities() {
  return api<{ facilities: Array<Record<string, unknown>> }>("/admission-portal-builder/website/facilities")
}

export async function createWebsiteFacility(body: Record<string, unknown>) {
  return api<{ id: string }>("/admission-portal-builder/website/facilities", {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function fetchWebsiteAnnouncements() {
  return api<{ announcements: Array<Record<string, unknown>> }>("/admission-portal-builder/website/announcements")
}

export type PortalWebsiteTestimonialItem = {
  id: string
  displayName: string
  relationship: string
  body: string
  imageStorageKey: string | null
  imageUrl: string | null
  sortOrder: number
  visible: boolean
}

export async function fetchWebsiteTestimonials() {
  return api<{ testimonials: PortalWebsiteTestimonialItem[] }>("/admission-portal-builder/website/testimonials")
}

export async function createWebsiteTestimonial(body: {
  displayName: string
  relationship?: string
  body: string
  imageStorageKey?: string
  sortOrder?: number
  visible?: boolean
}) {
  return api<{ id: string }>("/admission-portal-builder/website/testimonials", {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function patchWebsiteTestimonial(
  id: string,
  body: Partial<{
    displayName: string
    relationship: string
    body: string
    imageStorageKey: string
    sortOrder: number
    visible: boolean
  }>,
) {
  return api<{ ok: boolean }>(`/admission-portal-builder/website/testimonials/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}

export async function archiveWebsiteTestimonial(id: string) {
  return api<{ ok: boolean }>(`/admission-portal-builder/website/testimonials/${id}/archive`, { method: "POST" })
}

export async function fetchWebsitePreview() {
  return api<Record<string, unknown>>("/admission-portal-builder/preview")
}