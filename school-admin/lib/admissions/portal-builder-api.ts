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
  return api<{ publishedAt: string; publicationVersion: number; publishedFormVersion: number }>(
    "/admission-portal-builder/publish",
    { method: "POST" },
  )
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